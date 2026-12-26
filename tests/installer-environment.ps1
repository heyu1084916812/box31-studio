# Read-only Windows inventory for the clean-user test. No COM, no registration or install.
$ErrorActionPreference = 'Stop'
$bundle = 'local.box31.studio'
$identity = [Security.Principal.WindowsIdentity]::GetCurrent()
$principal = [Security.Principal.WindowsPrincipal]::new($identity)
$elevated = $principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
$debug = @(Get-ChildItem 'HKCU:\Software\Adobe\CSXS.*' -ErrorAction SilentlyContinue |
    Where-Object { $_.GetValue('PlayerDebugMode') -eq '1' } |
    Select-Object -ExpandProperty PSChildName)

$running = @(Get-Process -Name Illustrator -ErrorAction SilentlyContinue)
$candidates = @(
    $running | ForEach-Object { $_.Path }
    foreach ($hive in 'HKCU:', 'HKLM:') {
        $key = Get-Item -LiteralPath "$hive\SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\Illustrator.exe" -ErrorAction SilentlyContinue
        if ($key) { $key.GetValue('') }
    }
    Get-ChildItem -Path "$env:ProgramFiles\Adobe\Adobe Illustrator *\Support Files\Contents\Windows\Illustrator.exe" -File -ErrorAction SilentlyContinue |
        Select-Object -ExpandProperty FullName
)
$versions = @($candidates | Where-Object { $_ } | Sort-Object -Unique | ForEach-Object {
    $file = Get-Item -LiteralPath $_.Trim('"') -ErrorAction SilentlyContinue
    if ($file) { $file.VersionInfo.ProductVersion }
})

$locations = [ordered]@{User = "$env:APPDATA\Adobe\CEP\extensions"}
$upia = @()
foreach ($scope in 'CommonProgramW6432', 'CommonProgramFiles', 'CommonProgramFiles(x86)') {
    $base = [Environment]::GetEnvironmentVariable($scope)
    if (!$base -or ($locations.Values -contains "$base\Adobe\CEP\extensions")) { continue }
    $locations[$scope] = "$base\Adobe\CEP\extensions"
    $agent = "$base\Adobe\Adobe Desktop Common\RemoteComponents\UPI\UnifiedPluginInstallerAgent\UnifiedPluginInstallerAgent.exe"
    if (Test-Path -LiteralPath $agent -PathType Leaf) {
        $upia += [ordered]@{Scope=$scope; Version=(Get-Item -LiteralPath $agent).VersionInfo.FileVersion}
    }
}

$copies = @()
$unreadable = 0
foreach ($scope in $locations.Keys) {
    $folder = $locations[$scope]
    if (!(Test-Path -LiteralPath $folder -PathType Container)) { continue }
    foreach ($item in Get-ChildItem -LiteralPath $folder -Directory -Force) {
        $manifest = Join-Path $item.FullName 'CSXS\manifest.xml'
        $matchesId = $false
        $version = $null
        if ($item.Attributes -band [IO.FileAttributes]::ReparsePoint) {
            $unreadable++
        } elseif (Test-Path -LiteralPath $manifest -PathType Leaf) {
            try {
                $doc = [Xml.XmlDocument]::new()
                $doc.XmlResolver = $null
                $doc.Load($manifest)
                $matchesId = $doc.DocumentElement.GetAttribute('ExtensionBundleId') -ceq $bundle
                if ($matchesId) { $version = $doc.DocumentElement.GetAttribute('ExtensionBundleVersion') }
            } catch { $unreadable++ }
        }
        if ($matchesId -or $item.Name -eq $bundle) {
            $copies += [ordered]@{Scope=$scope; BundleMatches=$matchesId; DiskVersion=$version}
        }
    }
}

[ordered]@{
    Elevated = $elevated
    IllustratorVersions = $versions
    IllustratorRunning = ($running.Count -gt 0)
    DebugEnabled = $debug
    UPIAInStandardLocations = $upia
    Box31CopiesOnDisk = $copies
    UncheckedExtensionFolders = $unreadable
} | ConvertTo-Json -Depth 4
