# send-email.ps1
# 通过 Outlook COM 对象发送测试失败报警邮件
# 参数:
#   -HtmlReportFile  <HTML测试报告路径> (作为附件)
#   -ScreenshotFile  <截图路径> (可选，作为附件)

param(
    [Parameter(Mandatory=$true)]
    [string]$HtmlReportFile,

    [Parameter(Mandatory=$false)]
    [string]$ScreenshotFile
)

$ErrorActionPreference = "Stop"

$mail = $null
$outlook = $null

try {
    # 获取当前时间
    $timestamp = Get-Date -Format "yyyy/M/d HH:mm:ss"

    # 读取 failure-history.json 构建历史表格
    $historyJsonPath = Join-Path $PSScriptRoot "failure-history.json"
    $historyRows = ""
    $totalFailures = 0

    if (Test-Path $historyJsonPath) {
        $historyData = Get-Content -Path $historyJsonPath -Raw -Encoding UTF8 | ConvertFrom-Json
        $totalFailures = $historyData.Count
        foreach ($record in $historyData) {
            $screenshotText = if ($record.hasScreenshot) { "Yes" } else { "No" }
            $historyRows += @"
<tr>
<td style="padding:6px 10px;border:1px solid #ddd;text-align:center;">$($record.id)</td>
<td style="padding:6px 10px;border:1px solid #ddd;">$($record.time)</td>
<td style="padding:6px 10px;border:1px solid #ddd;text-align:center;">$screenshotText</td>
</tr>
"@
        }
    }

    if ($totalFailures -eq 0) {
        $historyRows = '<tr><td colspan="3" style="padding:10px;text-align:center;color:#999;">No history</td></tr>'
    }

    $cleanPath = $historyJsonPath -replace '\\','/'

    # 构建邮件正文 - 纯结构化信息，不含测试输出
    $htmlBody = @"
<html>
<body style="font-family: Segoe UI, Arial, sans-serif; padding: 20px; color: #d32f2f;">
<h2 style="margin:0 0 5px 0;">&#x1F6A8; PT Production Decision Fields Check - FAILED</h2>
<p style="font-weight:bold; font-size:16px; margin:10px 0 15px 0;">PT Error Alert - Production</p>
<p style="font-weight:bold; font-size:14px; margin:4px 0;"><b>Total Errors:</b> 1</p>
<p style="font-weight:bold; font-size:14px; margin:4px 0;"><b>Products Affected:</b> decision new client field is empty.</p>
<p style="font-weight:bold; font-size:14px; margin:4px 0;"><b>Field Range:</b> Account Location / Revenue Shift / Reporting Time Zone</p>

<hr style="border:1px solid #ccc; margin:15px 0;">

<h3 style="color:#d32f2f; margin:10px 0 5px 0;">Current Failure Details</h3>
<p style="font-weight:bold; font-size:14px; margin:4px 0;"><b>Time:</b> $timestamp</p>
<p style="font-weight:bold; font-size:14px; margin:4px 0;"><b>Test:</b> PT_check.test.ts</p>

<hr style="border:1px solid #ccc; margin:15px 0;">

<h3 style="color:#d32f2f; margin:10px 0 5px 0;">Failure History ($totalFailures total failures)</h3>
<p style="color:#666; font-size:12px; font-weight:normal;">To clean up history data, edit or delete: $cleanPath</p>

<table style="border-collapse:collapse; width:auto; margin:10px 0; font-size:13px; color:#333;">
<thead>
<tr style="background:#d32f2f; color:white;">
<th style="padding:8px 12px; text-align:center;">#</th>
<th style="padding:8px 12px; text-align:left;">Time</th>
<th style="padding:8px 12px; text-align:center;">Screenshot</th>
</tr>
</thead>
<tbody>
$historyRows
</tbody>
</table>

<p style="color:#666; font-size:12px; font-weight:normal; margin-top:15px;">See attached HTML report and screenshot for full test output details.</p>
</body>
</html>
"@

    # 启动 Outlook COM 对象
    $outlook = New-Object -ComObject Outlook.Application
    $mail = $outlook.CreateItem(0) # 0 = olMailItem

    # 收件人
    $mail.To = " David_Y_Wang@resourcepro.com;"

    # 主题
    $mail.Subject = "PT production decision fields are empty Now"

    # 添加 HTML 报告文件作为附件
    if (Test-Path $HtmlReportFile) {
        $mail.Attachments.Add($HtmlReportFile) | Out-Null
        Write-Host "Attached HTML report: $HtmlReportFile"
    } else {
        Write-Warning "HTML report file not found: $HtmlReportFile"
    }

    # 添加截图作为附件
    if ($ScreenshotFile -and (Test-Path $ScreenshotFile)) {
        $mail.Attachments.Add($ScreenshotFile) | Out-Null
        Write-Host "Attached screenshot: $ScreenshotFile"
    }

    $mail.HTMLBody = $htmlBody
    $mail.Importance = 2 # 2 = olImportanceHigh

    # 发送邮件
    $mail.Send()
    Write-Host "Email sent successfully to David_Y_Wang@resourcepro.com at $timestamp"

    # 同时保存一份到 .msg 文件
    $msgDir = Join-Path $PSScriptRoot "tests\email"
    if (-not (Test-Path $msgDir)) { New-Item -ItemType Directory -Path $msgDir -Force | Out-Null }
    $msgPath = Join-Path $msgDir "PT production decision fields are empty Now.msg"
    try {
        $mail2 = $outlook.CreateItem(0)
        $mail2.To = "David_Y_Wang@resourcepro.com"
        $mail2.Subject = "PT production decision fields are empty Now"
        $mail2.HTMLBody = $htmlBody
        $mail2.Importance = 2
        if (Test-Path $HtmlReportFile) { $mail2.Attachments.Add($HtmlReportFile) | Out-Null }
        if ($ScreenshotFile -and (Test-Path $ScreenshotFile)) { $mail2.Attachments.Add($ScreenshotFile) | Out-Null }
        $mail2.SaveAs($msgPath, 3) # 3 = olMSG
        Write-Host "Email also saved to: $msgPath"
    } catch {
        Write-Warning "Could not save .msg file: $_"
    }

} catch {
    Write-Error "Failed to send email: $_"
    exit 1
} finally {
    if ($null -ne $mail) {
        try { [System.Runtime.InteropServices.Marshal]::ReleaseComObject($mail) | Out-Null } catch {}
    }
    if ($null -ne $mail2) {
        try { [System.Runtime.InteropServices.Marshal]::ReleaseComObject($mail2) | Out-Null } catch {}
    }
    if ($null -ne $outlook) {
        try { [System.Runtime.InteropServices.Marshal]::ReleaseComObject($outlook) | Out-Null } catch {}
    }
    [System.GC]::Collect()
    [System.GC]::WaitForPendingFinalizers()
}
