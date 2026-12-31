# AIM Skills Hub installer for Windows PowerShell.
# Usage:
#   powershell -File install.ps1 previz claude
#   powershell -File install.ps1 previz claude -DryRun
#   powershell -File install.ps1 add owner/repo claude
#   powershell -File install.ps1 add hf:org/repo claude
#   powershell -File install.ps1 add pypi:pkg claude
#   powershell -File install.ps1 blender-addon owner/repo [-DryRun]
# Desktop apps (type app): prints/runs the stated winget command, or opens the official download URL.
# Never writes credentials. Never overwrites without a backup.

param(
  [Parameter(Position = 0)][string]$PackOrAdd,
  [Parameter(Position = 1)][string]$RepoOrTarget,
  [Parameter(Position = 2)][string]$MaybeTarget,
  [switch]$DryRun,
  [switch]$Yes
)

$ErrorActionPreference = "Stop"
$Hub = if ($env:AIM_HUB_URL) { $env:AIM_HUB_URL } else { "https://pakkoideas.github.io/aim-skills-hub" }
$HomeDir = if ($env:HOME) { $env:HOME } else { $env:USERPROFILE }

function Get-DestDirs([string]$Harness) {
  switch ($Harness) {
    "codex" { @((Join-Path $HomeDir ".codex/skills"), (Join-Path $HomeDir ".agents/skills")) }
    "claude" { @((Join-Path $HomeDir ".claude/skills")) }
    "gemini" { @((Join-Path $HomeDir ".gemini/skills"), (Join-Path $HomeDir ".agents/skills")) }
    default { throw "Target must be codex, claude, or gemini" }
  }
}

function Backup-IfNeeded([string]$Path) {
  if (Test-Path $Path) {
    $bak = "$Path.bak.$(Get-Date -Format yyyyMMddHHmmss)"
    Write-Output "Backup: $Path -> $bak"
    if (-not $DryRun) { Move-Item -LiteralPath $Path -Destination $bak }
  }
}

function Copy-Skill([string]$Src, [string]$Name, [string]$Harness) {
  foreach ($root in Get-DestDirs $Harness) {
    $dest = Join-Path $root $Name
    Write-Output "Write skill: $dest"
    if ($DryRun) {
      if (Test-Path $dest) { Write-Output "Would back up existing $dest before writing" }
      continue
    }
    New-Item -ItemType Directory -Force -Path $root | Out-Null
    Backup-IfNeeded $dest
    New-Item -ItemType Directory -Force -Path $dest | Out-Null
    Copy-Item -Path (Join-Path $Src "*") -Destination $dest -Recurse -Force
  }
}

function Install-Bundle([string]$Pack, [string]$Harness) {
  $work = Join-Path ([System.IO.Path]::GetTempPath()) ("aim-pack-" + [guid]::NewGuid().ToString())
  New-Item -ItemType Directory -Force -Path $work | Out-Null
  try {
    $zip = Join-Path $work "$Pack.zip"
    Write-Output "Download pack bundle: $Hub/packs/$Pack.zip"
    Invoke-WebRequest -Uri "$Hub/packs/$Pack.zip" -OutFile $zip
    $unpack = Join-Path $work "unpack"
    Expand-Archive -LiteralPath $zip -DestinationPath $unpack -Force
    $skillsRoot = Get-ChildItem -Path $unpack -Recurse -Directory -Filter skills | Select-Object -First 1
    if (-not $skillsRoot) { throw "Pack bundle has no skills folder" }
    Write-Output "Plan for pack $Pack -> $Harness"
    Get-ChildItem -Path $skillsRoot.FullName -Directory | Sort-Object Name | ForEach-Object {
      $skillMd = Join-Path $_.FullName "SKILL.md"
      if (-not (Test-Path $skillMd)) {
        Write-Output "Skip $($_.Name): no SKILL.md"
        return
      }
      Copy-Skill $_.FullName $_.Name $Harness
    }
  } finally {
    Remove-Item -LiteralPath $work -Recurse -Force -ErrorAction SilentlyContinue
  }
}

function Get-LicenseInfo([string]$Repo) {
  try {
    $data = Invoke-RestMethod -Uri "$Hub/skills.json"
    foreach ($skill in $data.skills) {
      $url = [string]$skill.repoUrl
      if ($url.ToLower().Contains($Repo.ToLower())) {
        $os = @{}
        if ($skill.install -and $skill.install.os) { $os = $skill.install.os }
        return @{
          License = $(if ($skill.license) { $skill.license } else { "Not stated" })
          Note = $(if ($skill.usageNote) { $skill.usageNote } elseif ($skill.licenseNote) { $skill.licenseNote } else { "" })
          Type = $(if ($skill.install) { $skill.install.type } else { "" })
          Brew = [string]$os.brew
          Winget = [string]$os.winget
          Flatpak = [string]$os.flatpak
          Apt = [string]$os.apt
          Snap = [string]$os.snap
          Url = [string]$os.url
          Name = $(if ($skill.name) { $skill.name } else { $Repo })
        }
      }
    }
  } catch {}
  return @{ License = "Not stated"; Note = "Confirm the LICENSE in the cloned repo before use."; Type = "" }
}

function Install-AppOs {
  param(
    [string]$Name,
    [string]$Brew,
    [string]$Winget,
    [string]$Flatpak,
    [string]$Apt,
    [string]$Snap,
    [string]$Url
  )
  Write-Output "Desktop app: $Name"
  if ($Winget) {
    if ($DryRun) { Write-Output "DRY: $Winget"; return }
    Write-Output "+ $Winget"
    Invoke-Expression $Winget
    return
  }
  if ($Url) {
    Write-Output "Official download: $Url"
    if ($DryRun) { Write-Output "DRY: open $Url"; return }
    Start-Process $Url
    return
  }
  if ($Brew) { Write-Output "Stated macOS command: $Brew"; return }
  if ($Flatpak) { Write-Output "Stated Linux command: $Flatpak"; return }
  Write-Output "No package-manager command stated for $Name. See the official README or download page."
}

function Parse-InstallSpec([string]$Raw) {
  if ($Raw -match "^hf-space:(.+)$") { return @{ Registry = "hf-space"; Spec = $Matches[1] } }
  if ($Raw -match "^hf-dataset:(.+)$") { return @{ Registry = "hf-dataset"; Spec = $Matches[1] } }
  if ($Raw -match "^(hf|huggingface):(.+)$") { return @{ Registry = "huggingface"; Spec = $Matches[2] } }
  if ($Raw -match "^gitlab:(.+)$") { return @{ Registry = "gitlab"; Spec = $Matches[1] } }
  if ($Raw -match "^codeberg:(.+)$") { return @{ Registry = "codeberg"; Spec = $Matches[1] } }
  if ($Raw -match "^pypi:(.+)$") { return @{ Registry = "pypi"; Spec = $Matches[1] } }
  if ($Raw -match "^npm:(.+)$") { return @{ Registry = "npm"; Spec = $Matches[1] } }
  if ($Raw -match "^cargo:(.+)$") { return @{ Registry = "cargo"; Spec = $Matches[1] } }
  if ($Raw -match "^(comfyui|comfy):(.+)$") { return @{ Registry = "comfyui"; Spec = $Matches[2] } }
  if ($Raw -match "^blender-ext:(.+)$") { return @{ Registry = "blender-ext"; Spec = $Matches[1] } }
  if ($Raw -match "^blender:(.+)$") { return @{ Registry = "blender"; Spec = $Matches[1] } }
  if ($Raw -match "^godot-asset:(.+)$") { return @{ Registry = "godot-asset"; Spec = $Matches[1] } }
  if ($Raw -match "^mcp:(.+)$") { return @{ Registry = "mcp"; Spec = $Matches[1] } }
  if ($Raw -match "^github:(.+)$") { return @{ Registry = "github"; Spec = $Matches[1] } }
  return @{ Registry = "github"; Spec = $Raw }
}

function Invoke-OrDry([string]$Command) {
  Write-Output "+ $Command"
  if ($DryRun) { Write-Output "Dry run: would run: $Command"; return }
  Invoke-Expression $Command
}

function Install-Pypi([string]$Pkg) {
  Write-Output "PyPI install: $Pkg"
  Write-Output "The AIM hub does not host these files."
  if (Get-Command uv -ErrorAction SilentlyContinue) { Invoke-OrDry "uv tool install $Pkg"; return }
  if (Get-Command pip -ErrorAction SilentlyContinue) { Invoke-OrDry "pip install $Pkg"; return }
  Write-Output "Install with: pip install $Pkg   or   uv tool install $Pkg"
}

function Install-Npm([string]$Pkg) {
  Write-Output "npm install: $Pkg"
  Write-Output "The AIM hub does not host these files."
  if (Get-Command npm -ErrorAction SilentlyContinue) {
    Invoke-OrDry "npm install -g $Pkg"
    Write-Output "Or one-shot: npx $Pkg"
    return
  }
  Write-Output "Install with: npm install -g $Pkg   or   npx $Pkg"
}

function Install-Cargo([string]$Crate) {
  Write-Output "crates.io install: $Crate"
  Write-Output "The AIM hub does not host these files."
  if (Get-Command cargo -ErrorAction SilentlyContinue) { Invoke-OrDry "cargo install $Crate"; return }
  Write-Output "Install with: cargo install $Crate"
}

function Install-HuggingFace([string]$Repo, [string]$Harness) {
  Write-Output "Hugging Face fetch: $Repo -> $Harness"
  Write-Output "The AIM hub does not host these files."
  $work = Join-Path ([System.IO.Path]::GetTempPath()) ("aim-hf-" + [guid]::NewGuid().ToString())
  $clone = Join-Path $work "src"
  Write-Output "Clone from source: https://huggingface.co/$Repo.git"
  if ($DryRun) {
    Write-Output "Dry run: would clone huggingface.co/$Repo"
    return
  }
  New-Item -ItemType Directory -Force -Path $work | Out-Null
  git clone --depth 1 "https://huggingface.co/$Repo.git" $clone
  $toolsRoot = Join-Path $HomeDir ".aim-skills"
  $tools = Join-Path $toolsRoot ("hf-" + ($Repo -replace "/", "-"))
  Write-Output "Keep source checkout: $tools"
  New-Item -ItemType Directory -Force -Path $toolsRoot | Out-Null
  Backup-IfNeeded $tools
  Copy-Item -LiteralPath $clone -Destination $tools -Recurse -Force
  Remove-Item -LiteralPath $work -Recurse -Force -ErrorAction SilentlyContinue
}

function Install-GitHost([string]$Repo, [string]$Harness, [string]$HostName, [string]$Tag, [string]$PathPrefix = "") {
  Write-Output "$Tag fetch: $Repo -> $Harness"
  Write-Output "The AIM hub does not host these files."
  $work = Join-Path ([System.IO.Path]::GetTempPath()) ("aim-$Tag-" + [guid]::NewGuid().ToString())
  $clone = Join-Path $work "src"
  $url = "https://$HostName/$PathPrefix$Repo.git"
  Write-Output "Clone from source: $url"
  if ($DryRun) {
    Write-Output "Dry run: would clone $url"
    return
  }
  New-Item -ItemType Directory -Force -Path $work | Out-Null
  git clone --depth 1 $url $clone
  $toolsRoot = Join-Path $HomeDir ".aim-skills"
  $tools = Join-Path $toolsRoot ("$Tag-" + ($Repo -replace "/", "-"))
  Write-Output "Keep source checkout: $tools"
  New-Item -ItemType Directory -Force -Path $toolsRoot | Out-Null
  Backup-IfNeeded $tools
  Copy-Item -LiteralPath $clone -Destination $tools -Recurse -Force
  Remove-Item -LiteralPath $work -Recurse -Force -ErrorAction SilentlyContinue
}

function Install-BlenderExt([string]$Slug) {
  Write-Output "Blender Extension: $Slug"
  Write-Output "The AIM hub does not host these files."
  Write-Output "Official page: https://extensions.blender.org/add-ons/$Slug/"
  if (Get-Command blender -ErrorAction SilentlyContinue) { Invoke-OrDry "blender --command extension install $Slug"; return }
  Write-Output "Install with Blender 4.2+: blender --command extension install $Slug"
}

function Install-GodotAsset([string]$AssetId) {
  Write-Output "Godot Asset Library entry: $AssetId"
  Write-Output "The AIM hub does not host these files."
  Write-Output "Official page: https://godotengine.org/asset-library/asset/$AssetId"
  Write-Output "Install via the Godot Editor AssetLib tab or download from the official page."
}

function Install-ComfyUi([string]$Repo) {
  Write-Output "ComfyUI custom node: $Repo"
  Write-Output "The AIM hub does not host these files."
  if ($Repo -like "*/*") {
    $root = if ($env:COMFYUI_PATH) { $env:COMFYUI_PATH } else { Join-Path $HomeDir "ComfyUI" }
    $dest = Join-Path (Join-Path $root "custom_nodes") ($Repo -replace "/", "-")
    Write-Output "Clone into $dest (set COMFYUI_PATH to override)"
    if ($DryRun) { Write-Output "Dry run: would clone https://github.com/$Repo.git -> $dest"; return }
    git clone --depth 1 "https://github.com/$Repo.git" $dest
    return
  }
  if (Get-Command comfy -ErrorAction SilentlyContinue) { Invoke-OrDry "comfy node registry-install $Repo"; return }
  Write-Output "Install with Comfy CLI: comfy node registry-install $Repo"
  Write-Output "Registry page: https://registry.comfy.org/nodes/$Repo"
}

function Install-RegistryAdd([string]$Raw, [string]$Harness) {
  $parsed = Parse-InstallSpec $Raw
  $registry = [string]$parsed.Registry
  $spec = [string]$parsed.Spec
  Write-Output "Registry: $registry"
  Write-Output "Spec: $spec"
  switch ($registry) {
    "github" { Install-FromSource $spec $Harness }
    "huggingface" { Install-HuggingFace $spec $Harness }
    "hf-space" { Install-GitHost $spec $Harness "huggingface.co" "hf-space" "spaces/" }
    "hf-dataset" { Install-GitHost $spec $Harness "huggingface.co" "hf-dataset" "datasets/" }
    "gitlab" { Install-GitHost $spec $Harness "gitlab.com" "gitlab" }
    "codeberg" { Install-GitHost $spec $Harness "codeberg.org" "codeberg" }
    "pypi" { Install-Pypi $spec }
    "npm" { Install-Npm $spec }
    "cargo" { Install-Cargo $spec }
    "comfyui" { Install-ComfyUi $spec }
    "blender" { Install-BlenderAddon $spec }
    "blender-ext" { Install-BlenderExt $spec }
    "godot-asset" { Install-GodotAsset $spec }
    "mcp" { Install-FromSource $spec $Harness }
    default { throw "Unknown registry: $registry" }
  }
}

function Install-FromSource([string]$Repo, [string]$Harness) {
  if ($Repo -notmatch "^[^/]+/[^/]+$") { throw "Repo must look like owner/repo" }
  $info = Get-LicenseInfo $Repo
  if ($info.Type -eq "blender-addon") {
    Install-BlenderAddon $Repo
    return
  }
  if ($info.Type -eq "app") {
    Write-Output "License: $($info.License)"
    Write-Output "Usage: $($info.Note)"
    Write-Output "The AIM hub does not host these files."
    Install-AppOs -Name $($info.Name) -Brew $($info.Brew) -Winget $($info.Winget) -Flatpak $($info.Flatpak) -Apt $($info.Apt) -Snap $($info.Snap) -Url $($info.Url)
    return
  }
  Write-Output "License: $($info.License)"
  Write-Output "Usage: $($info.Note)"
  Write-Output "Fetch-from-source install for $Repo -> $Harness"
  Write-Output "The AIM hub does not host these files."
  $work = Join-Path ([System.IO.Path]::GetTempPath()) ("aim-src-" + [guid]::NewGuid().ToString())
  $clone = Join-Path $work "src"
  Write-Output "Clone from source: https://github.com/$Repo.git"
  if ($DryRun) {
    Write-Output "Dry run: would inspect the clone for SKILL.md folders and README steps"
    foreach ($root in Get-DestDirs $Harness) { Write-Output "Would write discovered skills under $root" }
    Write-Output "Would print README install steps and MCP config if present"
    return
  }
  New-Item -ItemType Directory -Force -Path $work | Out-Null
  git clone --depth 1 "https://github.com/$Repo.git" $clone
  $found = $false
  Get-ChildItem -Path $clone -Recurse -Filter SKILL.md | Where-Object { $_.FullName -notmatch "\\.git\\" } | ForEach-Object {
    $found = $true
    $dir = $_.Directory.FullName
    $name = $_.Directory.Name
    if ($dir -eq $clone) { $name = ($Repo -replace "/", "-") }
    Copy-Skill $dir $name $Harness
  }
  $toolsRoot = Join-Path $HomeDir ".aim-skills"
  $tools = Join-Path $toolsRoot ($Repo -replace "/", "-")
  Write-Output "Keep source checkout: $tools"
  New-Item -ItemType Directory -Force -Path $toolsRoot | Out-Null
  Backup-IfNeeded $tools
  Copy-Item -LiteralPath $clone -Destination $tools -Recurse -Force
  $readme = Join-Path $tools "README.md"
  if (Test-Path $readme) {
    Write-Output "README: $readme"
    Write-Output "Follow the README install steps. Do not invent commands."
  }
  if ($info.Type -eq "mcp") {
    Write-Output "MCP server: configure from the README. This installer does not write credentials or API keys."
    Write-Output "Codex: ~/.codex/config.toml  Claude Code: .mcp.json or claude mcp add  Gemini: ~/.gemini/settings.json"
  }
  if (-not $found) { Write-Output "No SKILL.md found. Source is in $tools for the README steps." }
  Remove-Item -LiteralPath $work -Recurse -Force -ErrorAction SilentlyContinue
}

function Confirm-Addon([string]$Repo, [string]$License, [string]$Note) {
  Write-Output "Add-on $Repo"
  Write-Output "License: $License"
  Write-Output "Usage: $Note"
  if ($Yes -or $DryRun) { return $true }
  $answer = Read-Host "Fetch $Repo from the original repo? [y/N]"
  return @("y", "Y", "yes", "YES") -contains $answer
}

function Install-Addons([string]$Pack, [string]$Harness) {
  $manifest = Invoke-RestMethod -Uri "$Hub/packs/$Pack.json"
  foreach ($item in @($manifest.addons)) {
    $slug = [string]$item.sourceSlug
    if (-not $slug) { continue }
    if (Confirm-Addon $slug ([string]$item.license) ([string]$item.usageNote)) {
      $kind = if ($item.install) { [string]$item.install.type } else { "" }
      if ($kind -eq "blender-addon") {
        Install-BlenderAddon $slug
        continue
      }
      if ($kind -eq "app") {
        Install-FromSource $slug $Harness
        continue
      }
      if ($Harness -eq "all") {
        foreach ($one in @("codex", "claude", "gemini")) { Install-FromSource $slug $one }
      } else {
        Install-FromSource $slug $Harness
      }
    }
  }
}

function Find-Blender {
  if ($env:BLENDER -and (Test-Path $env:BLENDER)) { return $env:BLENDER }
  $cmd = Get-Command blender -ErrorAction SilentlyContinue
  if ($cmd) { return $cmd.Source }
  $candidates = @()
  $pf = ${env:ProgramFiles}
  if ($pf) {
    $candidates += Get-ChildItem -Path (Join-Path $pf "Blender Foundation") -Directory -ErrorAction SilentlyContinue |
      ForEach-Object { Join-Path $_.FullName "blender.exe" }
  }
  $candidates += @(
    "$HomeDir\AppData\Local\Programs\Blender Foundation\Blender\blender.exe"
  )
  foreach ($path in $candidates) {
    if ($path -and (Test-Path $path)) { return $path }
  }
  return $null
}

function Test-BlenderVersion42([string]$VersionLine) {
  if (-not $VersionLine) { return $false }
  $match = [regex]::Match($VersionLine, "(\d+)\.(\d+)")
  if (-not $match.Success) { return $false }
  $major = [int]$match.Groups[1].Value
  $minor = [int]$match.Groups[2].Value
  return ($major -gt 4) -or (($major -eq 4) -and ($minor -ge 2))
}

function Get-GitHubLatestZip([string]$Repo) {
  $headers = @{
    Accept = "application/vnd.github+json"
    "User-Agent" = "AIM-Skills-Hub-installer"
  }
  $data = Invoke-RestMethod -Uri "https://api.github.com/repos/$Repo/releases/latest" -Headers $headers
  $zips = @($data.assets | Where-Object { $_.name -match '\.zip$' -and $_.browser_download_url })
  if (-not $zips) { throw "No .zip asset on the latest GitHub release for $Repo" }
  $picked = $zips | Sort-Object {
    $name = $_.name.ToLower()
    $source = if ($name -match "source") { 0 } else { 1 }
    $nemo = if ($name -match "nemo") { 1 } else { 0 }
    "{0}-{1}-{2}" -f $source, $nemo, $name
  } | Select-Object -Last 1
  return @{
    Url = [string]$picked.browser_download_url
    Name = [string]$picked.name
    Tag = [string]$data.tag_name
    Page = [string]$data.html_url
  }
}

function Write-BlenderManualSteps([string]$ZipUrl, [string]$ZipName) {
  Write-Output "Manual install (documented by the Nemo Kit README):"
  Write-Output "  1. Download $ZipName from $ZipUrl"
  Write-Output "     (or https://github.com/mysteropodes/nemo-for-blender/releases/latest)."
  Write-Output "  2. Drag the zip onto the Blender window and click OK,"
  Write-Output "     or Edit › Preferences › Get Extensions › Install from Disk."
  Write-Output "  3. Edit › Preferences › Add-ons › Nemo Kit › Create the Motion workspace."
  Write-Output "  Needs Blender 5.2+ on Mac (Apple silicon), Windows, or Linux."
}

function Install-BlenderAddon([string]$Repo) {
  if ($Repo -notmatch "^[^/]+/[^/]+$") { throw "Repo must look like owner/repo" }
  $info = Get-LicenseInfo $Repo
  Write-Output "Blender add-on install for $Repo"
  Write-Output "License: $($info.License)"
  Write-Output "Usage: $($info.Note)"
  Write-Output "The AIM hub does not host these files. Zip comes from GitHub Releases."
  $zip = Get-GitHubLatestZip $Repo
  Write-Output "Latest release: $($zip.Tag) $($zip.Page)"
  Write-Output "Release zip: $($zip.Name)"
  Write-Output "Download URL: $($zip.Url)"
  $work = Join-Path ([System.IO.Path]::GetTempPath()) ("aim-blender-" + [guid]::NewGuid().ToString())
  $zipPath = Join-Path $work $zip.Name
  $blender = Find-Blender
  $verLine = ""
  if ($blender) {
    Write-Output "Found Blender: $blender"
    try {
      $verLine = (& $blender --version 2>$null | Select-Object -First 1)
      if ($verLine) { Write-Output "Blender version: $verLine" }
    } catch {}
  } else {
    Write-Output "Blender not found on PATH (set BLENDER to the blender.exe path to use the CLI)."
  }
  if ($DryRun) {
    Write-Output "Dry run: would download $($zip.Url) -> $zipPath"
    if ($blender -and (Test-BlenderVersion42 $verLine)) {
      Write-Output "Would run (Blender 4.2+ extensions CLI):"
      Write-Output "  $blender --command extension install-file -r user_default -e $zipPath"
    } elseif ($blender) {
      Write-Output "This Blender build is older than 4.2, so --command extension is not available."
      Write-Output "Legacy add-on path (Blender Python API, pre-4.2):"
      Write-Output "  $blender --background --python-expr `"import bpy; bpy.ops.preferences.addon_install(filepath=r'$zipPath'); bpy.ops.preferences.addon_enable(module='nemo_kit'); bpy.ops.wm.save_userpref()`""
      Write-BlenderManualSteps $zip.Url $zip.Name
    } else {
      Write-BlenderManualSteps $zip.Url $zip.Name
    }
    Write-Output "After install: Edit › Preferences › Add-ons › Nemo Kit › Create the Motion workspace."
    Write-Output "Nemo Kit README requires Blender 5.2+."
    return
  }
  New-Item -ItemType Directory -Force -Path $work | Out-Null
  try {
    Write-Output "Download $($zip.Url)"
    Invoke-WebRequest -Uri $zip.Url -OutFile $zipPath
    if ($blender -and (Test-BlenderVersion42 $verLine)) {
      Write-Output "Install via Blender extensions CLI:"
      Write-Output "  $blender --command extension install-file -r user_default -e $zipPath"
      & $blender --command extension install-file -r user_default -e $zipPath
      Write-Output "Then Edit › Preferences › Add-ons › Nemo Kit › Create the Motion workspace."
      Write-Output "Nemo Kit README requires Blender 5.2+."
      return
    }
    if ($blender) {
      Write-Output "This Blender build is older than 4.2, so --command extension is not available."
      Write-Output "Running the documented Python API install."
      & $blender --background --python-expr "import bpy; bpy.ops.preferences.addon_install(filepath=r'$zipPath'); bpy.ops.preferences.addon_enable(module='nemo_kit'); bpy.ops.wm.save_userpref()"
    }
    Write-BlenderManualSteps $zip.Url $zip.Name
  } finally {
    Remove-Item -LiteralPath $work -Recurse -Force -ErrorAction SilentlyContinue
  }
}

Write-Output "AIM Skills Hub installer"
Write-Output "HOME=$HomeDir"
Write-Output "Hub=$Hub"
if ($DryRun) { Write-Output "Dry run: nothing will be written" }

if ($PackOrAdd -eq "blender-addon") {
  if (-not $RepoOrTarget) { throw "Usage: install.ps1 blender-addon owner/repo [-DryRun]" }
  Install-BlenderAddon $RepoOrTarget
  Write-Output "Done"
  return
}

if ($PackOrAdd -eq "add") {
  if (-not $RepoOrTarget -or -not $MaybeTarget) { throw "Usage: install.ps1 add owner/repo <codex|claude|gemini>" }
  Install-RegistryAdd $RepoOrTarget $MaybeTarget
  Write-Output "Done"
  return
}

if (-not $PackOrAdd -or -not $RepoOrTarget) {
  throw "Usage: install.ps1 <pack> <codex|claude|gemini|all>"
}

function Install-PackApps([string]$Pack) {
  Write-Output "Desktop apps for pack $Pack"
  $manifest = Invoke-RestMethod -Uri "$Hub/packs/$Pack.json"
  foreach ($item in @($manifest.entries)) {
    $inst = $item.install
    $kind = if ($inst) { [string]$inst.type } else { "" }
    if ($kind -eq "app") {
      $os = if ($inst.os) { $inst.os } else { @{} }
      Write-Output "Pack app $($item.name)"
      Write-Output "License: $($item.license)"
      if ($item.usageNote) { Write-Output "Usage: $($item.usageNote)" }
      if ($item.replaces) { Write-Output "Replaces: $($item.replaces)" }
      Install-AppOs -Name $item.name -Brew ([string]$os.brew) -Winget ([string]$os.winget) -Flatpak ([string]$os.flatpak) -Apt ([string]$os.apt) -Snap ([string]$os.snap) -Url ([string]$os.url)
      continue
    }
    $stated = if ($inst) { $(if ($inst.claudeCode) { $inst.claudeCode } else { $inst.codex }) } else { "" }
    Write-Output "Pack tool $($item.name) ($kind)"
    Write-Output "License: $($item.license)"
    if ($item.replaces) { Write-Output "Replaces: $($item.replaces)" }
    if ($stated) { Write-Output "Stated install: $stated" }
  }
}

if ($RepoOrTarget -eq "all") {
  foreach ($one in @("codex", "claude", "gemini")) { Install-Bundle $PackOrAdd $one }
  Install-PackApps $PackOrAdd
  Install-Addons $PackOrAdd "all"
} else {
  Install-Bundle $PackOrAdd $RepoOrTarget
  Install-PackApps $PackOrAdd
}

Write-Output "Done"
