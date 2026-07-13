function delay(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitForGenerationUnlock(timeoutMs = 15000, intervalMs = 50) {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
        if (document.body?.dataset?.generating !== 'true') return;
        await delay(intervalMs);
    }
    throw new Error('等待生成解锁超时');
}

/**
 * @param {object} context
 * @param {'regenerate' | 'continue'} type
 */
async function invokeViaGenerate(context, type) {
    if (typeof context.generate !== 'function') {
        throw new Error('generate API 不可用');
    }
    await context.generate(type);
}

/**
 * @param {object} context
 * @param {'regenerate' | 'continue'} type
 */
async function invokeViaSlashAlias(context, type) {
    if (typeof context.executeSlashCommandsWithOptions !== 'function') {
        throw new Error('slash API 不可用');
    }
    const command = type === 'regenerate' ? '/regen' : '/cont';
    const result = await context.executeSlashCommandsWithOptions(`${command} await=true`, {
        forceChatTrigger: false,
        handleParserErrors: false,
        handleExecutionErrors: true,
    });
    if (result?.isError) {
        throw new Error(result.errorMessage || `${command} 执行失败`);
    }
}

/**
 * @param {'regenerate' | 'continue'} type
 */
async function invokeViaUiButton(type) {
    const id = type === 'regenerate' ? 'option_regenerate' : 'option_continue';
    const btn = document.getElementById(id);
    if (!btn) {
        throw new Error(`找不到 ${type} 按钮`);
    }
    btn.click();

    const deadline = Date.now() + 300000;
    while (Date.now() < deadline) {
        if (document.body?.dataset?.generating === 'true') break;
        await delay(50);
    }
    while (Date.now() < deadline) {
        if (document.body?.dataset?.generating !== 'true') return;
        await delay(100);
    }
    throw new Error('等待生成完成超时');
}

/**
 * @param {object} context
 * @param {'regenerate' | 'continue'} type
 */
export async function invokeGenerationAction(context, type) {
    await waitForGenerationUnlock();

    const attempts = [
        () => invokeViaGenerate(context, type),
        () => invokeViaSlashAlias(context, type),
        () => invokeViaUiButton(type),
    ];

    let lastError = null;
    for (const attempt of attempts) {
        try {
            await attempt();
            return;
        } catch (err) {
            lastError = err;
            console.warn(`[Dummy] ${type} fallback:`, err?.message || err);
        }
    }

    throw lastError || new Error(`${type} 执行失败`);
}
