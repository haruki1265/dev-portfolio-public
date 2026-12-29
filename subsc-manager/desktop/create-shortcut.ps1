# デスクトップに「サブスク管理」のアイコンを置く。フォルダを移したら、もう一度実行する。
$app = Split-Path $PSScriptRoot
$path = Join-Path ([Environment]::GetFolderPath('Desktop')) 'サブスク管理.lnk'
$link = (New-Object -ComObject WScript.Shell).CreateShortcut($path)
$link.TargetPath = Join-Path $env:SystemRoot 'System32\wscript.exe'
$link.Arguments = '"{0}"' -f (Join-Path $PSScriptRoot 'start.vbs')
$link.WorkingDirectory = $app
$link.IconLocation = '{0},0' -f (Join-Path $app 'app\favicon.ico')
$link.Description = 'サブスクの更新日と合計を見る'
$link.Save()
Write-Output "置きました：$path"
