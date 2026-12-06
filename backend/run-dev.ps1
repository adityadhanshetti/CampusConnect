# Loads backend/.env (KEY=value lines) into the environment, then starts the API.
Get-Content "$PSScriptRoot\.env" | ForEach-Object {
    if ($_ -match '^\s*([A-Z_]+)=(.*)$') { Set-Item -Path "Env:$($Matches[1])" -Value $Matches[2].Trim() }
}
Set-Location $PSScriptRoot
mvn spring-boot:run
