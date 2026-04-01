/**
 * Auto_check Scheduler
 * 
 * 定时运行 Playwright 测试，失败时通过 Outlook 发送报警邮件。
 * 
 * 运行模式: 每 30 分钟自动运行一次，启动时立即执行一次
 * 
 * 启动方式:
 *   npm run scheduler
 *   或
 *   node scheduler.js
 */

const schedule = require('node-schedule');
const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

// ========== 配置 ==========
const PROJECT_DIR = __dirname;
const TEST_FILE = 'tests/PT_check.test.ts';
const SCREENSHOT_PATH = path.join(PROJECT_DIR, 'screenshot.png');
const HTML_REPORT_PATH = path.join(PROJECT_DIR, 'test-report.html');
const EMAIL_SCRIPT = path.join(PROJECT_DIR, 'send-email.ps1');
const LOG_FILE = path.join(PROJECT_DIR, 'scheduler.log');
const FAILURE_HISTORY_FILE = path.join(PROJECT_DIR, 'failure-history.json');

// 定时运行时间 (小时)
const SCHEDULE_HOURS = [7, 9, 12, 15, 17, 19];

// 循环间隔 (分钟)
const INTERVAL_MINUTES = 30;

// ========== 日志工具 ==========
function log(message) {
    const timestamp = new Date().toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai' });
    const line = `[${timestamp}] ${message}`;
    console.log(line);
    try {
        fs.appendFileSync(LOG_FILE, line + '\n', 'utf8');
    } catch (e) {
        // 日志写入失败不影响主流程
    }
}

// ========== 失败历史日志 ==========
function loadFailureHistory() {
    try {
        if (fs.existsSync(FAILURE_HISTORY_FILE)) {
            return JSON.parse(fs.readFileSync(FAILURE_HISTORY_FILE, 'utf8'));
        }
    } catch (e) {
        log('警告: 无法读取失败历史日志 - ' + e.message);
    }
    return [];
}

function saveFailureHistory(history) {
    try {
        fs.writeFileSync(FAILURE_HISTORY_FILE, JSON.stringify(history, null, 2), 'utf8');
    } catch (e) {
        log('警告: 无法保存失败历史日志 - ' + e.message);
    }
}

function addFailureRecord(stdout, stderr) {
    const history = loadFailureHistory();
    history.push({
        id: history.length + 1,
        time: new Date().toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai' }),
        isoTime: new Date().toISOString(),
        stdout: (stdout || '').substring(0, 5000), // 截断避免过大
        stderr: (stderr || '').substring(0, 5000),
        hasScreenshot: fs.existsSync(SCREENSHOT_PATH)
    });
    saveFailureHistory(history);
    return history;
}

// ========== HTML 报告生成 ==========
function generateHtmlReport(stdout, stderr, failureHistory) {
    const timestamp = new Date().toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai' });
    const escapeHtml = (str) => (str || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');

    // 构建历史失败记录表格行
    const historyRows = failureHistory.map(record => `
        <tr>
            <td style="padding:8px;border:1px solid #ddd;text-align:center;">${record.id}</td>
            <td style="padding:8px;border:1px solid #ddd;">${escapeHtml(record.time)}</td>
            <td style="padding:8px;border:1px solid #ddd;">${record.hasScreenshot ? '✅ Yes' : '❌ No'}</td>
            <td style="padding:8px;border:1px solid #ddd;max-width:600px;overflow:hidden;">
                <details><summary>Click to expand</summary>
                <pre style="white-space:pre-wrap;font-size:12px;">${escapeHtml(record.stdout)}</pre>
                </details>
            </td>
        </tr>`).join('\n');

    const html = `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <title>PT Check Test Report</title>
    <style>
        body { font-family: Segoe UI, Arial, sans-serif; padding: 20px; background: #fafafa; }
        h1 { color: #d32f2f; }
        h2 { color: #333; border-bottom: 2px solid #d32f2f; padding-bottom: 5px; }
        .alert-box { background: #fff3f3; border-left: 5px solid #d32f2f; padding: 15px 20px; margin: 20px 0; border-radius: 4px; }
        .alert-box p { margin: 5px 0; font-weight: bold; color: #d32f2f; font-size: 15px; }
        pre { background: #f5f5f5; padding: 15px; border-radius: 5px; overflow-x: auto; font-size: 13px; border: 1px solid #ddd; }
        table { border-collapse: collapse; width: 100%; margin: 10px 0; }
        th { background: #d32f2f; color: white; padding: 10px; text-align: left; }
        tr:nth-child(even) { background: #f9f9f9; }
        .footer { color: #999; font-size: 12px; margin-top: 30px; border-top: 1px solid #ddd; padding-top: 10px; }
    </style>
</head>
<body>
    <h1>&#x1F6A8; PT Production Decision Fields Check - FAILED</h1>
    
    <div class="alert-box">
        <p>PT Error Alert - Production</p>
        <p>Total Errors: 1</p>
        <p>Products Affected: decision new client field is empty.</p>
        <p>Field Range: Account Location / Revenue Shift / Reporting Time Zone</p>
    </div>

    <h2>Current Failure Details</h2>
    <p><strong>Time:</strong> ${timestamp}</p>
    <p><strong>Test:</strong> PT_check.test.ts</p>

    <h3>STDOUT</h3>
    <pre>${escapeHtml(stdout)}</pre>

    <h3>STDERR</h3>
    <pre>${escapeHtml(stderr)}</pre>

    <h2>Failure History (${failureHistory.length} total failures)</h2>
    <p style="color:#666;font-size:13px;">
        To clean up history data, edit or delete: <code>${FAILURE_HISTORY_FILE.replace(/\\/g, '/')}</code>
    </p>
    <table>
        <thead>
            <tr>
                <th style="width:50px;">#</th>
                <th style="width:200px;">Time</th>
                <th style="width:100px;">Screenshot</th>
                <th>Test Output</th>
            </tr>
        </thead>
        <tbody>
            ${historyRows || '<tr><td colspan="4" style="padding:10px;text-align:center;">No previous failures</td></tr>'}
        </tbody>
    </table>

    <div class="footer">
        Auto_check Scheduler | Generated at ${timestamp}
    </div>
</body>
</html>`;

    fs.writeFileSync(HTML_REPORT_PATH, html, 'utf8');
    log('HTML 报告已生成: ' + HTML_REPORT_PATH);
    return HTML_REPORT_PATH;
}

// ========== 核心：运行测试 ==========
function runTest() {
    log('========================================');
    log('开始运行测试: ' + TEST_FILE);
    log('========================================');

    let testPassed = false;
    let stdout = '';
    let stderr = '';

    try {
        const result = execSync(
            `npx playwright test ${TEST_FILE} --project=chromium`, 
            {
                cwd: PROJECT_DIR,
                stdio: 'pipe',
                timeout: 15 * 60 * 1000, // 15分钟超时
                encoding: 'utf8',
                env: { ...process.env, FORCE_COLOR: '0' } // 禁用颜色码方便记录
            }
        );
        stdout = result || '';
        testPassed = true;
    } catch (error) {
        stdout = error.stdout || '';
        stderr = error.stderr || '';
        testPassed = false;
    }

    if (testPassed) {
        log('✅ 测试通过！');
        return;
    }

    // ===== 第一次失败，自动重试一次 =====
    log('❌ 第一次测试失败，30秒后自动重试...');
    
    // 等待30秒再重试，避免临时网络/页面加载问题
    execSync('timeout /t 30 /nobreak >nul 2>&1', { shell: true, windowsHide: true });

    log('🔄 开始重试测试...');
    let retryPassed = false;
    let retryStdout = '';
    let retryStderr = '';

    try {
        const retryResult = execSync(
            `npx playwright test ${TEST_FILE} --project=chromium`,
            {
                cwd: PROJECT_DIR,
                stdio: 'pipe',
                timeout: 15 * 60 * 1000,
                encoding: 'utf8',
                env: { ...process.env, FORCE_COLOR: '0' }
            }
        );
        retryStdout = retryResult || '';
        retryPassed = true;
    } catch (retryError) {
        retryStdout = retryError.stdout || '';
        retryStderr = retryError.stderr || '';
        retryPassed = false;
    }

    if (retryPassed) {
        log('✅ 重试成功！测试通过（第一次为临时失败）');
        return;
    }

    // ===== 两次都失败，发送报警 =====
    log('❌ 重试也失败！两次均未通过，准备发送报警邮件...');

    // 合并两次失败的输出
    const combinedStdout = '=== First Attempt ===\n' + stdout + '\n\n=== Retry Attempt ===\n' + retryStdout;
    const combinedStderr = '=== First Attempt ===\n' + stderr + '\n\n=== Retry Attempt ===\n' + retryStderr;

    // 1. 记录到失败历史日志
    const failureHistory = addFailureRecord(combinedStdout, combinedStderr);
    log('失败历史已更新，当前共 ' + failureHistory.length + ' 条失败记录');
    log('失败历史日志位置: ' + FAILURE_HISTORY_FILE);

    // 2. 生成 HTML 报告文件（作为邮件附件）
    const htmlReportPath = generateHtmlReport(combinedStdout, combinedStderr, failureHistory);

    // 3. 检查截图是否存在
    const screenshotExists = fs.existsSync(SCREENSHOT_PATH);
    if (screenshotExists) {
        log('截图已找到: ' + SCREENSHOT_PATH);
    } else {
        log('警告: 未找到截图文件 (screenshot.png)');
    }

    // 4. 调用 PowerShell 发送 Outlook 邮件
    sendEmail(htmlReportPath, screenshotExists ? SCREENSHOT_PATH : null);
}

// ========== 发送邮件 ==========
function sendEmail(htmlReportFile, screenshotFile) {
    log('正在通过 Outlook 发送邮件...');

    let psCommand = `powershell -ExecutionPolicy Bypass -File "${EMAIL_SCRIPT}" -HtmlReportFile "${htmlReportFile}"`;
    if (screenshotFile) {
        psCommand += ` -ScreenshotFile "${screenshotFile}"`;
    }

    try {
        const output = execSync(psCommand, {
            cwd: PROJECT_DIR,
            stdio: 'pipe',
            timeout: 2 * 60 * 1000, // 2分钟超时
            encoding: 'utf8'
        });
        log('邮件发送结果: ' + (output || '').trim());
        log('✅ 报警邮件已发送至 David_Y_Wang@resourcepro.com');
    } catch (error) {
        log('❌ 邮件发送失败: ' + (error.stderr || error.message));
        log('请检查 Outlook 是否已启动并正常登录。');
    }
}

// ========== 注册定时任务 ==========
function setupScheduler() {
    log('');
    log('╔══════════════════════════════════════════════╗');
    log('║   Auto_check Scheduler 已启动               ║');
    log('║   定时运行 PT_check 测试                     ║');
    log('╚══════════════════════════════════════════════╝');
    log('');
    log(`模式: 每 ${INTERVAL_MINUTES} 分钟循环运行一次`);

    // 每 30 分钟运行一次
    schedule.scheduleJob(`0 */${INTERVAL_MINUTES} * * * *`, () => {
        const now = new Date().toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai' });
        log(`⏰ 定时触发 (每${INTERVAL_MINUTES}分钟) - ${now} - 开始运行测试`);
        runTest();
    });

    log('');
    log('调度器正在运行中，请保持此窗口开启...');
    log('按 Ctrl+C 停止调度器');
    log('');
}

// ========== 处理进程信号 ==========
process.on('SIGINT', () => {
    log('');
    log('调度器已停止 (收到 SIGINT)');
    schedule.gracefulShutdown().then(() => process.exit(0));
});

process.on('SIGTERM', () => {
    log('调度器已停止 (收到 SIGTERM)');
    schedule.gracefulShutdown().then(() => process.exit(0));
});

process.on('uncaughtException', (error) => {
    log('未捕获的异常: ' + error.message);
    log(error.stack);
});

// ========== 启动 ==========

setupScheduler();

// 启动时固定运行一次测试
log('启动时立即运行一次测试...');
runTest();
