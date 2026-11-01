$ErrorActionPreference = 'Stop'
$phpPath = 'C:\xampp\php\php.exe'
if (-not (Test-Path -LiteralPath $phpPath)) { $phpPath = 'php' }
$adminUsername = Read-Host 'Administrator username'
$adminFullName = Read-Host 'Administrator full name'
$adminEmail = Read-Host 'Administrator email'
$adminSecret = Read-Host 'Administrator password' -AsSecureString
$adminConfirm = Read-Host 'Confirm password' -AsSecureString
$secretPtr = [IntPtr]::Zero
$confirmPtr = [IntPtr]::Zero
$previousEncoding = $OutputEncoding
try {
    $OutputEncoding = New-Object System.Text.UTF8Encoding($false)
    $secretPtr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($adminSecret)
    $confirmPtr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($adminConfirm)
    $plainSecret = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($secretPtr)
    $plainConfirm = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($confirmPtr)
    if ($plainSecret -cne $plainConfirm) { throw 'The passwords do not match.' }
    # Standard input keeps the password out of command arguments and history.
    @($adminUsername, $adminFullName, $adminEmail, $plainSecret, $plainConfirm) |
        & $phpPath (Join-Path $PSScriptRoot 'create-admin.php')
    if ($LASTEXITCODE -ne 0) { throw 'Administrator creation failed.' }
} finally {
    $OutputEncoding = $previousEncoding
    if ($secretPtr -ne [IntPtr]::Zero) { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($secretPtr) }
    if ($confirmPtr -ne [IntPtr]::Zero) { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($confirmPtr) }
    $plainSecret = $null
    $plainConfirm = $null
    $adminSecret.Dispose()
    $adminConfirm.Dispose()
}
