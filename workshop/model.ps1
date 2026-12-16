# One local, short, CPU-only geometry task. Stop before a sustained workload.
param([switch]$Final,[switch]$Export,[switch]$Doors)
$ErrorActionPreference='Stop'
Set-Location -LiteralPath (Split-Path -Parent $PSScriptRoot)
$exe=Join-Path $env:ProgramFiles 'Blender Foundation\Blender 5.2\blender.exe'
function Get-AvailableMiB {
  return [int]((Get-CimInstance -ClassName Win32_OperatingSystem).FreePhysicalMemory/1024)
}
$low=$initial=Get-AvailableMiB
if($initial -lt 1350 -or (Get-PSDrive -Name (Get-Location).Drive.Name).Free -lt 3GB){throw 'Memory or disk reserve too small. Deferring model build.'}
$env:OMP_NUM_THREADS='1'
$env:OPENBLAS_NUM_THREADS='1'
$arguments='--background --factory-startup -t 1 --python-exit-code 1 --python workshop/build.py'
if($Export){$arguments='--background --factory-startup -t 1 --disable-autoexec "Vela - Atelier.blend" --python-exit-code 1 --python workshop/write.py'}
if($Doors){$arguments='--background --factory-startup -t 1 --disable-autoexec "Vela - Atelier.blend" --python-exit-code 1 --python workshop/doors.py'}
if($Final){$arguments+=' -- final'}
$t=Get-Date
$p=Start-Process -FilePath $exe -ArgumentList $arguments -PassThru -WindowStyle Hidden -RedirectStandardOutput "$pwd/lab/bench.log" -RedirectStandardError "$pwd/lab/blender-error.log"
$handle=$p.Handle
$p.PriorityClass='BelowNormal'
$reason='exit'
$peak=0
while(-not $p.WaitForExit(380)){
 $low=[Math]::Min([int]$low,(Get-AvailableMiB))
 $p.Refresh()
 $peak=[Math]::Max([int]$peak,[int]($p.WorkingSet64/1MB))
 if($low -lt 780 -or ((Get-Date)-$t).TotalSeconds -gt 28){
   $reason='reserve/timeout'
   if(-not $p.HasExited){$p.Kill()}
   break
 }
}
$p.WaitForExit()
$report=[ordered]@{time=(Get-Date -Format o);initial=$initial;low=$low;peak=$peak;code=$p.ExitCode;condition=$reason;ms=[int]((Get-Date)-$t).TotalMilliseconds;final=$Final.IsPresent;export=$Export.IsPresent;doors=$Doors.IsPresent}
$log=$report|ConvertTo-Json -Compress
Add-Content -LiteralPath 'lab/authoring.jsonl' -Encoding ASCII -Value $log
Get-Content lab/bench.log,lab/blender-error.log -Tail 12
Write-Output $log
if($reason -ne 'exit' -or $p.ExitCode -ne 0){throw 'Blender did not finish'}
