$ErrorActionPreference = 'Stop'
$version = $env:DAYLOOM_BETA_VERSION
if ($version -cnotmatch '^(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)-beta\.[1-9][0-9]*$') {
    throw 'Provide a beta version such as 0.1.0-beta.1.'
}
foreach ($name in @('DAYLOOM_UPDATER_PUBLIC_KEY', 'TAURI_SIGNING_PRIVATE_KEY', 'DAYLOOM_WINDOWS_CERT_PFX')) {
    if ([string]::IsNullOrWhiteSpace([Environment]::GetEnvironmentVariable($name))) {
        throw "The Windows beta environment is missing $name."
    }
}
$repo = 'https://github.com/aditya-codes-git/Dayloom/releases/download'
$temp = Join-Path ([IO.Path]::GetTempPath()) ([Guid]::NewGuid().ToString('n'))
New-Item -ItemType Directory -Path $temp | Out-Null
$cert = $null
try {
    $pfx = Join-Path $temp 'signing.pfx'
    [IO.File]::WriteAllBytes($pfx, [Convert]::FromBase64String($env:DAYLOOM_WINDOWS_CERT_PFX))
    $password = [Security.SecureString]::new()
    if ($env:DAYLOOM_WINDOWS_CERT_PASSWORD) {
        $password = ConvertTo-SecureString $env:DAYLOOM_WINDOWS_CERT_PASSWORD -AsPlainText -Force
    }
    $cert = Import-PfxCertificate -FilePath $pfx -Password $password -CertStoreLocation Cert:\CurrentUser\My |
        Where-Object HasPrivateKey | Select-Object -First 1
    if (-not $cert) { throw 'The Windows signing bundle has no usable private key.' }

    $config = @{
        version = $version
        bundle = @{
            createUpdaterArtifacts = $true
            windows = @{
                certificateThumbprint = $cert.Thumbprint
                digestAlgorithm = 'sha256'
                timestampUrl = 'http://timestamp.digicert.com'
                tsp = $true
            }
        }
        plugins = @{
            updater = @{
                pubkey = $env:DAYLOOM_UPDATER_PUBLIC_KEY.Trim()
                endpoints = @("$repo/dayloom-beta-feed/beta.json")
            }
        }
    }
    $overlay = Join-Path $temp 'tauri.beta.json'
    $config | ConvertTo-Json -Depth 8 | Set-Content -LiteralPath $overlay -Encoding utf8NoBOM
    pnpm tauri build --ci --target x86_64-pc-windows-msvc --config $overlay -- --locked
    if ($LASTEXITCODE -ne 0) { throw 'The signed Windows build failed.' }

    $installers = @(Get-ChildItem -LiteralPath 'src-tauri/target/x86_64-pc-windows-msvc/release/bundle/nsis' -Filter '*.exe' -File)
    $installer = @($installers | Where-Object Name -Like "*$version*")
    if ($installer.Length -ne 1) { throw 'Expected one setup EXE for the requested version.' }
    $installer = $installer[0]
    $signaturePath = $installer.FullName + '.sig'
    if (-not (Test-Path -LiteralPath $signaturePath)) { throw 'The updater signature is missing.' }
    $signature = Get-AuthenticodeSignature -LiteralPath $installer.FullName
    if ($signature.Status -ne 'Valid' -or $null -eq $signature.TimeStamperCertificate) {
        throw 'The setup EXE needs a valid timestamped Authenticode signature.'
    }
    New-Item -ItemType Directory -Force -Path 'beta-staging' | Out-Null
    Copy-Item -LiteralPath @($installer.FullName, $signaturePath) -Destination 'beta-staging'
    $asset = [Uri]::EscapeDataString($installer.Name)
    @{
        version = $version
        platforms = @{
            'windows-x86_64' = @{
                url = "$repo/v$version/$asset"
                signature = (Get-Content -LiteralPath $signaturePath -Raw).Trim()
            }
        }
    } | ConvertTo-Json -Depth 6 | Set-Content -LiteralPath 'beta-staging/beta.json' -Encoding utf8NoBOM
    (Get-FileHash -LiteralPath $installer.FullName -Algorithm SHA256).Hash |
        Set-Content -LiteralPath 'beta-staging/sha256.txt' -Encoding utf8NoBOM
} finally {
    if ($cert -and (Test-Path -LiteralPath "Cert:\CurrentUser\My\$($cert.Thumbprint)")) {
        Remove-Item -LiteralPath "Cert:\CurrentUser\My\$($cert.Thumbprint)"
    }
    foreach ($name in @('signing.pfx', 'tauri.beta.json')) {
        $path = Join-Path $temp $name
        if (Test-Path -LiteralPath $path) { Remove-Item -LiteralPath $path }
    }
    Remove-Item -LiteralPath $temp
}
