// ==UserScript==
// @name         论坛小脚本-全能看帖与提取辅助
// @namespace    http://tampermonkey.net/
// @version      15.52
// @description  无缝翻页、悬浮预览、资源提取、屏蔽高亮关键词、按用户/UID屏蔽、已读记忆、修复复制Bug、115离线下载、书签收藏与云备份
// @author       鲜切红薯片
//
// 【维护规则】每次功能变更后，必须同步更新项目根目录的 README.md 文件。
// README.md 是项目的核心文档，供开发者和 AI 工具快速了解项目架构和功能。
// 更新内容包括：功能列表、配置项、API 说明、变更日志等。
// @match        *://sehuatang.net/*
// @match        *://*.sehuatang.net/*
// @match        *://sehuatang.org/*
// @match        *://127.0.0.1:20000/*
// @match        *://*.127.0.0.1:20000/*
// @match        *://127.0.0.1:14000/*
// @match        *://192.168.0.88:14000/*
// @match        *://*.sehuatang.org/*
// @grant        GM_openInTab
// @grant        GM_setValue
// @grant        GM_getValue
// @grant        GM_addStyle
// @grant        GM_xmlhttpRequest
// @connect      *
// @require      https://lib.baomitu.com/jszip/3.10.1/jszip.min.js
// @downloadURL https://raw.githubusercontent.com/1210418430/customviewed98t/main/brower.js
// @updateURL https://raw.githubusercontent.com/1210418430/customviewed98t/main/brower.js
// ==/UserScript==

(function() {
    'use strict';
    // 整段脚本同步启动的起点（卡顿归因用：判断长任务是不是落在本脚本的启动代码里）
    const _tBoot0 = performance.now();
    let _tBootEnd = 0;                          // 脚本末尾写入
    // 启动分段打点：真实页面里「脚本同步启动」实测 350~570ms，夹具上只有 60~90ms，
    // 分成几段记下各自耗时，才能知道时间花在哪一段
    const _bootMarks = [];
    const bootMark = (label) => { _bootMarks.push(label + '=' + Math.round(performance.now() - _tBoot0)); };

    if (!document.body) return;

    // ================= 配置与状态 =================
    const STATE = {
        blocked: GM_getValue('custom_blocked_keywords', []) || [],
        blockedUsers: GM_getValue('custom_blocked_users', []) || [],
        highlighted: GM_getValue('custom_highlight_keywords', []) || [],
        readLinks: GM_getValue('custom_read_links', []) || [],
        autoLoadNextPage: GM_getValue('custom_auto_load', false),
        autoExtractOnLoad: GM_getValue('custom_auto_extract', true),
        imageCount: GM_getValue('custom_image_count', 2),
        imageSize: GM_getValue('custom_image_size', '120px'),
        imageDisplayMode: GM_getValue('custom_image_display_mode', 'stack'), // 'stack' | 'scroll' 图片展示方式
        listMultiColumn: GM_getValue('custom_list_multi_column', true), // 列表多列开关
        listColumns: GM_getValue('custom_list_columns', 3), // 列表页多列显示的列数 2~5
        titleCopyEnabled: GM_getValue('custom_title_copy', true), // 标题下方复制一份纯文本
        stickyHeadEnabled: GM_getValue('custom_sticky_head', true), // 多列下标题吸顶（卡顿时可关）
        cvOptimize: GM_getValue('custom_cv_optimize', true),        // 屏幕外卡片跳过渲染（卡死排查可关）
        stickyTitleFont: GM_getValue('custom_sticky_title_font', 18), // 吸顶区标题字号 px
        buttonStyle: GM_getValue('custom_button_style', 'rect'), // 'rect' | 'circle' 收藏/打开按钮样式
        scrollBallEnabled: GM_getValue('custom_scroll_ball_enabled', true),
        scrollJumpAmount: GM_getValue('custom_scroll_jump_amount', '2/3'), // '1' | '2/3' | '1/2' 快捷跳转量
        scrollJumpMode: GM_getValue('custom_scroll_jump_mode', 'zx'), // 'zx' | 'mouse' 快捷跳转方式
        scrollJumpMouseHold: GM_getValue('custom_scroll_jump_mouse_hold', 'smooth'), // 'jump' | 'smooth' | 'interval' 鼠标长按模式
        scrollJumpMouseSpeed: GM_getValue('custom_scroll_jump_mouse_speed', 400), // 平滑滚动速度 px/s
        scrollJumpMouseInterval: GM_getValue('custom_scroll_jump_mouse_interval', 500), // 间隔模式 ms
        concurrentEnabled: GM_getValue('custom_concurrent_enabled', false),
        concurrentCount: GM_getValue('custom_concurrent_count', 3),
        concurrentDelay: GM_getValue('custom_concurrent_delay', 600),
        attachLimit: GM_getValue('custom_attach_limit', 12), // 单帖最多读取多少个附件（种子/TXT/压缩包）
        netDebug: GM_getValue('custom_net_debug', false), // 打印每个网络请求（排障用，默认关）
        searchShowImage: GM_getValue('custom_search_show_image', true), // 搜索页卡片显示封面图（默认开，可关）
        offline115Cid: GM_getValue('offline_115_cid', '0'),
        offline115CidName: GM_getValue('offline_115_cid_name', '根目录'),
        offline115AutoOpen: GM_getValue('offline_115_auto_open', false),
        offline115Favorites: GM_getValue('offline_115_favorites', []),
        offline115FavMax: GM_getValue('offline_115_fav_max', 5),
        lightboxCenterRatio: GM_getValue('custom_lightbox_center', 33),
        offline115NewFolder: GM_getValue('offline_115_new_folder', ''),
        offline115Urls: GM_getValue('offline_115_urls', ''),
        offline115RenameRules: GM_getValue('offline_115_rename_rules', []),
        offline115LogMaxLines: GM_getValue('offline_115_log_max', 100),
        quickReplyText: GM_getValue('custom_quick_reply_text', '谢谢楼主分享'),
        resetWidth: GM_getValue('custom_reset_width', false),
        resetWidthPx: GM_getValue('custom_reset_width_px', 1500),
        hiddenTids: GM_getValue('custom_hidden_tids', []),
        hiddenTidsMaxDays: GM_getValue('custom_hidden_tids_max_days', 30),
        logBubble: GM_getValue('custom_log_bubble', true),
        panelMinimized: false,
        panelStartMinimized: GM_getValue('custom_panel_start_minimized', false),
        panelPosition: GM_getValue('custom_panel_position', 'bottom-right'), // 'bottom-right' | 'center' | 'top-left'
        dashboardPosition: GM_getValue('custom_dashboard_position', 'center'), // 'center' | 'bottom-right' | 'top-left'
        bulkLoadPageCount: GM_getValue('custom_bulk_load_count', 3),
        autoBulkLoadOnPageLoad: GM_getValue('custom_auto_bulk_load', false),
        gistToken: GM_getValue('custom_gist_token', ''),
        gistId: GM_getValue('custom_gist_id', ''),
        gistBackupEnabled: GM_getValue('custom_gist_backup_enabled', false),
        bookmarks: GM_getValue('custom_bookmarks', []),
        bookmarksGistBackupEnabled: GM_getValue('custom_bookmarks_gist_backup', false),
        bookmarksPanelActiveTab: GM_getValue('custom_bookmarks_active_tab', 'important'),
        dashboardX: GM_getValue('custom_dashboard_x', null),
        dashboardY: GM_getValue('custom_dashboard_y', null),
        dashboardW: GM_getValue('custom_dashboard_w', 750),
        dashboardH: GM_getValue('custom_dashboard_h', 520),
        scrollBallX: GM_getValue('custom_scroll_ball_x', null),
        scrollBallY: GM_getValue('custom_scroll_ball_y', null),
        scrollSpeed1: GM_getValue('custom_scroll_speed_1', 80),
        scrollSpeed2: GM_getValue('custom_scroll_speed_2', 200),
        scrollSpeed3: GM_getValue('custom_scroll_speed_3', 400),
        scrollMaxSpeed: GM_getValue('custom_scroll_max_speed', 600),
        scrollSensitivity: GM_getValue('custom_scroll_sensitivity', 2),
        threadCache: {},
        isLoadingNextPage: false,
        nextPageUrl: document.querySelector('a.nxt') ? document.querySelector('a.nxt').href : null
    };

    if (!Array.isArray(STATE.blocked)) STATE.blocked = [];
    if (!Array.isArray(STATE.blockedUsers)) STATE.blockedUsers = [];
    if (!Array.isArray(STATE.highlighted)) STATE.highlighted = [];
    if (!Array.isArray(STATE.readLinks)) STATE.readLinks = [];
    if (!Array.isArray(STATE.hiddenTids)) STATE.hiddenTids = [];
    if (!Array.isArray(STATE.bookmarks)) STATE.bookmarks = [];
    STATE.listColumns = Math.max(2, Math.min(5, parseInt(STATE.listColumns, 10) || 3));
    // 吸顶区标题字号范围 14~30px
    STATE.stickyTitleFont = Math.max(14, Math.min(30, parseInt(STATE.stickyTitleFont, 10) || 18));
    STATE.tempUnhiddenSet = new Set(); // 会话级临时解除隐藏，刷新后恢复
    bootMark('读取设置');

    // ================= 书签操作 =================
    const addBookmark = (tid, title, url, type) => {
        const idx = STATE.bookmarks.findIndex(b => b.tid === tid);
        const now = Date.now();
        if (idx >= 0) {
            STATE.bookmarks[idx].type = type;
            STATE.bookmarks[idx].addedAt = now;
            STATE.bookmarks[idx].title = title;
            STATE.bookmarks[idx].url = url;
        } else {
            STATE.bookmarks.push({ tid, title, url, type, addedAt: now });
        }
        saveState('custom_bookmarks', STATE.bookmarks);
        if (STATE.bookmarksGistBackupEnabled && STATE.gistToken) {
            setTimeout(() => gistBookmarksBackup(true), 2000);
        }
        return idx >= 0 ? 'updated' : 'added';
    };
    const removeBookmark = (tid) => {
        STATE.bookmarks = STATE.bookmarks.filter(b => b.tid !== tid);
        saveState('custom_bookmarks', STATE.bookmarks);
        if (STATE.bookmarksGistBackupEnabled && STATE.gistToken) {
            setTimeout(() => gistBookmarksBackup(true), 2000);
        }
    };
    const isBookmarked = (tid) => STATE.bookmarks.some(b => b.tid === tid);
    const getBookmarkType = (tid) => {
        const b = STATE.bookmarks.find(b => b.tid === tid);
        return b ? b.type : null;
    };

    // 存储写入也是同步 IPC（Tampermonkey 里 GM_setValue 会等扩展回应），
    // 卡顿排查时如果它耗时异常要能看见 —— 写进日志服务，不占主线程等太久
    const saveState = (key, value) => {
        const _t0 = performance.now();
        GM_setValue(key, value);
        const _ms = performance.now() - _t0;
        if (_ms > 500) { try { logToFile('[存储] GM_setValue ' + key + ' 耗时 ' + Math.round(_ms) + 'ms（同步阻塞）'); } catch (e) {} }
    };

    // ---- 隐藏记录的条目归一化 ----
    // 历史上有过三种写法：[tid, ts]、纯 tid 字符串、{tid, ts} 对象（云备份/本地备份还原时混进来）。
    // 只要有一处不是 [tid, ts]，`entry[0]` 就会变成 undefined，Set 里塞满 'tid=undefined'
    // —— 记录条数看着没变，但一条都匹配不上，表现就是"刷新后隐藏的帖子全回来了"。
    const parseHiddenEntry = (entry, fallbackTs) => {
        let tid, ts;
        if (Array.isArray(entry)) { tid = entry[0]; ts = entry[1]; }
        else if (entry && typeof entry === 'object') { tid = entry.tid != null ? entry.tid : entry.id; ts = entry.ts != null ? entry.ts : entry.time; }
        else { tid = entry; ts = fallbackTs; }
        tid = String(tid == null ? '' : tid).replace(/\D/g, '');
        if (!tid) return null;
        ts = Number(ts);
        // 时间戳缺失/非法时按"刚记录"处理，宁可多留也不要误删用户的记录
        if (!Number.isFinite(ts) || ts <= 0) ts = fallbackTs;
        return [tid, ts];
    };

    // ---- 从帖子链接里取 tid ----
    // Discuz 有伪静态：forum.php?mod=viewthread&tid=123、thread-123-1-1.html、thread-123.html
    // 只认 `tid=` 的话，伪静态皮肤下隐藏/收藏/记录全都不工作
    const tidFromHref = (href) => {
        if (!href) return '';
        const s = String(href);
        const m = s.match(/[?&]tid=(\d+)/)
            || s.match(/thread-(\d+)(?:-|\.|$)/)
            || s.match(/[?&]ptid=(\d+)/);
        return m ? m[1] : '';
    };

    // ---- 卡顿归因 ----
    // 旧版「卡顿自检」只报一个毫秒数，看不出是谁占的；v15.45 换成带脚本归属的「卡顿归因」，
    // 它要用到后面才定义的 logToFile，所以整段挪到 perfMark 之后

    // 自动清理过期记录 + 构建 Set 加速查找
    const HIDDEN_TID_SET = new Set();
    (function _cleanupHiddenTids() {
        const now = Date.now();
        // 0 / 非法值 = 永久保留（老代码写成 `days || 30`，把"永久"当成了 30 天；
        // 更糟的是如果存的是字符串 "0"，`"0" || 30` 得到 "0"，"0" * 86400000 = 0，
        // maxAge 变成 0 → 每次打开页面都把全部隐藏记录判为过期删光）
        const days = Number(STATE.hiddenTidsMaxDays);
        const maxAge = (!Number.isFinite(days) || days <= 0) ? Infinity : days * 86400000;

        const kept = [];
        let dropped = 0;
        (STATE.hiddenTids || []).forEach(raw => {
            const entry = parseHiddenEntry(raw, now);
            if (!entry) { dropped++; return; }
            if (now - entry[1] > maxAge) return;
            kept.push(entry);
            HIDDEN_TID_SET.add('tid=' + entry[0]);
        });
        STATE.hiddenTids = kept;
        if (dropped > 0) {
            console.warn('[隐藏记录] 有 ' + dropped + ' 条格式无法识别，已丢弃');
        }
        saveState('custom_hidden_tids', STATE.hiddenTids);
    })();
    const markAsRead = (url) => {
        if (!STATE.readLinks.includes(url)) {
            STATE.readLinks.push(url);
            if (STATE.readLinks.length > 1000) STATE.readLinks.shift();
            saveState('custom_read_links', STATE.readLinks);
        }
    };

    // ================= CSS 样式注入 =================
    GM_addStyle(`
        #custom-hover-tooltip {
            position: fixed; z-index: 100000; background: #fff; border: 1px solid #ccc;
            box-shadow: 0 4px 12px rgba(0,0,0,0.2); padding: 10px; border-radius: 5px;
            display: none; max-width: 550px; pointer-events: none;
        }
        .custom-highlight { background-color: #fffacd !important; }
        .custom-hidden { display: none !important; }
        .custom-keyword-tag { background: #e9ecef; color: #495057; padding: 2px 6px; border-radius: 3px; font-size: 12px; display: inline-flex; align-items: center; gap: 5px; margin: 2px; }
        .custom-del-btn { color: #dc3545; cursor: pointer; font-weight: bold; }
        .custom-viewed-tag { background: #6c757d; color: #fff; padding: 2px 6px; border-radius: 3px; font-size: 12px; margin-left: 8px; font-weight: normal; vertical-align: middle; }
        #custom-img-lightbox {
            position: fixed; z-index: 200000; top: 0; left: 0; width: 100vw; height: 100vh;
            background: rgba(0,0,0,0.85); display: flex; align-items: center; justify-content: center;
            cursor: zoom-out; transition: opacity 0.2s;
        }
        #custom-img-lightbox img {
            max-width: 90vw; max-height: 90vh; object-fit: contain; border-radius: 6px;
            box-shadow: 0 8px 32px rgba(0,0,0,0.5);
        }
        #custom-img-lightbox .custom-lb-zone {
            position: absolute; top: 0; height: 100%; cursor: pointer;
            display: flex; align-items: center; justify-content: center;
            transition: background 0.2s;
        }
        #custom-img-lightbox .custom-lb-zone:hover { background: rgba(255,255,255,0.08); }
        #custom-img-lightbox .custom-lb-zone-label {
            font-size: 18px; color: rgba(255,255,255,0.6); font-weight: bold;
            padding: 12px 20px; border-radius: 8px; pointer-events: none;
            background: rgba(0,0,0,0.3); backdrop-filter: blur(4px);
        }
        #custom-img-lightbox .custom-lb-zone:hover .custom-lb-zone-label {
            color: #fff; background: rgba(0,0,0,0.5);
        }
        #custom-img-lightbox .custom-lb-counter {
            position: absolute; bottom: 16px; left: 50%; transform: translateX(-50%);
            color: #fff; font-size: 14px; text-shadow: 0 2px 8px rgba(0,0,0,0.6);
        }
        #custom-115-folder-picker {
            position: fixed; z-index: 210000; top: 0; left: 0; width: 100vw; height: 100vh;
            background: rgba(0,0,0,0.6); display: flex; align-items: center; justify-content: center;
        }
        #custom-115-folder-picker .fp-box {
            background: #fff; border-radius: 8px; width: 420px; max-height: 70vh;
            display: flex; flex-direction: column; box-shadow: 0 8px 32px rgba(0,0,0,0.3);
        }
        #custom-115-folder-picker .fp-header {
            display: flex; align-items: center; justify-content: space-between;
            padding: 12px 16px; border-bottom: 1px solid #eee; font-weight: bold; font-size: 14px;
        }
        #custom-115-folder-picker .fp-header .fp-close { cursor: pointer; font-size: 22px; color: #999; }
        #custom-115-folder-picker .fp-header .fp-close:hover { color: #333; }
        #custom-115-folder-picker .fp-breadcrumb {
            padding: 8px 16px; font-size: 12px; color: #007bff; border-bottom: 1px solid #f0f0f0;
            display: flex; gap: 4px; flex-wrap: wrap;
        }
        #custom-115-folder-picker .fp-breadcrumb span { cursor: pointer; }
        #custom-115-folder-picker .fp-breadcrumb span:hover { text-decoration: underline; }
        #custom-115-folder-picker .fp-list {
            flex: 1; overflow-y: auto; padding: 8px 0;
        }
        #custom-115-folder-picker .fp-item {
            padding: 8px 16px; cursor: pointer; font-size: 13px; display: flex; align-items: center; gap: 8px;
        }
        #custom-115-folder-picker .fp-item:hover { background: #f5f5f5; }
        #custom-115-folder-picker .fp-item.fp-selected { background: #e8f0fe; color: #1a73e8; }
        #custom-115-folder-picker .fp-footer {
            padding: 10px 16px; border-top: 1px solid #eee; display: flex; justify-content: flex-end; gap: 8px;
        }
        #custom-115-folder-picker .fp-footer button {
            padding: 6px 16px; border-radius: 4px; border: none; cursor: pointer; font-size: 13px;
        }
        .custom-persistent-toast {
            position: fixed; bottom: 80px; right: 60px; z-index: 310000; color: #fff;
            padding: 10px 14px; border-radius: 6px; font-size: 13px; font-weight: bold;
            box-shadow: 0 4px 12px rgba(0,0,0,0.3); max-width: 520px; min-width: 260px;
            word-break: break-word; display: flex; align-items: flex-start; gap: 8px;
            transition: opacity 0.3s; pointer-events: auto;
        }
        .custom-persistent-toast .pt-msg { flex: 1; line-height: 1.5; }
        .custom-persistent-toast .pt-btn {
            flex-shrink: 0; cursor: pointer; border: 1px solid rgba(255,255,255,0.5);
            border-radius: 3px; color: #fff; font-size: 12px; padding: 2px 6px;
            line-height: 1.4; white-space: nowrap;
        }
        .custom-persistent-toast .pt-btn:hover { background: rgba(255,255,255,0.2); }
        /* 移动端：标题列最小宽度防止塌缩 */
        @media (max-width: 768px) {
            tbody[id^="normalthread_"] th { min-width: 120px; }
            tbody[id^="normalthread_"] th a.xst,
            tbody[id^="normalthread_"] th a[href*="thread-"] {
                word-break: break-word; white-space: normal;
            }
            /* 提取区图片适配移动端宽度 */
            .custom-extracted img {
                max-width: 100% !important; height: auto !important;
            }
            .custom-extracted {
                padding-left: 8px !important;
            }
            /* 按钮行移动端不换行溢出处理 */
            .custom-extracted > div[style*="display:flex"] {
                flex-wrap: wrap !important;
            }
            /* 日志气泡：手机上占满整行宽度 */
            #custom-log-bubbles {
                left: 8px !important;
                right: 8px !important;
                bottom: 12px !important;
                max-width: none !important;
                align-items: stretch !important;
            }
        }

        /* ============ 列表页多列网格布局 ============ */
        table.custom-grid-mode {
            display: flex !important;
            flex-wrap: wrap;
            align-items: flex-start;
            gap: 10px;
            width: 100% !important;
            table-layout: auto !important;
            border-collapse: separate !important;
            border-spacing: 0 !important;
        }
        table.custom-grid-mode > colgroup,
        table.custom-grid-mode > thead { display: none !important; }
        /* 帖子卡片 */
        table.custom-grid-mode > tbody[id^="normalthread_"] {
            display: block;
            /* 只渲染视口附近的卡片：100 张卡片一次性从 table 布局切成 flex 布局要 400ms+，
               加了这条之后屏幕外的卡片浏览器直接跳过，重排成本降一个量级 */
            content-visibility: auto;
            contain-intrinsic-size: auto 320px;            flex: 0 0 calc((100% - (var(--custom-cols, 3) - 1) * 10px) / var(--custom-cols, 3));
            max-width: calc((100% - (var(--custom-cols, 3) - 1) * 10px) / var(--custom-cols, 3));
            box-sizing: border-box;
            margin: 0 !important;
            padding: 8px 10px;
            background: #fff;
            border: 1px solid #e3e6ea;
            border-radius: 8px;
            /* 注意：这里不能用 overflow:hidden，否则卡片内的 sticky 标题会失效 */
            overflow: visible;
        }
        table.custom-grid-mode > tbody[id^="normalthread_"]:hover {
            border-color: #c9d4e3;
            box-shadow: 0 2px 8px rgba(0,0,0,0.06);
        }
        /* 设置里关掉「屏幕外卡片跳过渲染」时用这条（排查「页面无响应」时对比用） */
        table.custom-grid-mode.custom-no-cv > tbody[id^="normalthread_"] {
            content-visibility: visible;
            contain-intrinsic-size: none;
        }
        /* 分页分隔行 / 页脚等非帖子 tbody 占满整行 */
        table.custom-grid-mode > tbody:not([id^="normalthread_"]) {
            display: block;
            flex: 0 0 100%;
            max-width: 100%;
        }
        /* 排行榜（ranklist）的表头行「主题 / 版块 / 作者 / 热度」在卡片模式下没意义 */
        table.custom-grid-mode > tbody > tr.th { display: none !important; }
        /* 隐藏类优先级最高 */
        table.custom-grid-mode > tbody.custom-hidden { display: none !important; }
        /* 卡片内：第一行 [图标][标题]，第二行 [作者][热度/回复]，第三行 [版块]（排行榜页才有） */
        table.custom-grid-mode > tbody[id^="normalthread_"] > tr {
            display: grid;
            /* 第一列必须写死宽度：排行榜的「版块」单元格 max-content 能到 150px，
               用 auto 会让 1fr 的标题列只剩十几像素（标题一个字一行） */
            grid-template-columns: 24px minmax(0, 1fr) auto;
            column-gap: 6px;
            row-gap: 2px;
            align-items: baseline;
            margin: 0;
            border: none !important;
            background: none !important;
        }
        table.custom-grid-mode > tbody[id^="normalthread_"] > tr > td,
        table.custom-grid-mode > tbody[id^="normalthread_"] > tr > th {
            display: block;
            border: none !important;
            padding: 0 !important;
            background: none !important;
            text-align: left !important;
        }
        table.custom-grid-mode > tbody[id^="normalthread_"] > tr > td.icn {
            grid-column: 1; grid-row: 1;
            min-width: 0;
        }
        table.custom-grid-mode > tbody[id^="normalthread_"] > tr > td.icn img {
            max-width: 100% !important; height: auto !important;
        }
        table.custom-grid-mode > tbody[id^="normalthread_"] > tr > th.common {
            grid-column: 2 / span 2; grid-row: 1;
            min-width: 0 !important;
            font-weight: normal;
        }
        table.custom-grid-mode > tbody[id^="normalthread_"] > tr > td.by,
        table.custom-grid-mode > tbody[id^="normalthread_"] > tr > td.num,
        table.custom-grid-mode > tbody[id^="normalthread_"] > tr > td.frm {
            font-size: 11px;
            color: #888;
            min-width: 0;
            overflow: hidden;
            text-overflow: ellipsis;
            white-space: nowrap;
        }
        /* 作者 + 热度同一行；版块单独一行垫在最下面（没有版块列时这一行自然消失） */
        table.custom-grid-mode > tbody[id^="normalthread_"] > tr > td.by {
            grid-column: 1 / span 2; grid-row: 2;
        }
        table.custom-grid-mode > tbody[id^="normalthread_"] > tr > td.num {
            grid-column: 3; grid-row: 2; justify-self: end;
        }
        table.custom-grid-mode > tbody[id^="normalthread_"] > tr > td.frm {
            grid-column: 1 / span 3; grid-row: 3;
        }
        /* 搬进吸顶区的作者/热度/版块行（搬过去后就不再是 tr 的直接子元素） */
        table.custom-grid-mode .custom-meta-line {
            display: flex;
            flex-wrap: wrap;
            align-items: baseline;
            gap: 0 8px;
            margin: 2px 0 4px;
            font-size: 11px;
            line-height: 1.5;
            color: #888;
        }
        table.custom-grid-mode .custom-meta-line > td {
            display: block !important;
            min-width: 0;
            max-width: 100%;
            padding: 0 !important;
            border: none !important;
            background: none !important;
            overflow: hidden;
            text-overflow: ellipsis;
            white-space: nowrap;
            font-size: 11px;
            color: #888;
        }
        table.custom-grid-mode .custom-meta-line > td.num { margin-left: auto; flex: 0 0 auto; }
        table.custom-grid-mode .custom-meta-line > td.by { flex: 1 1 auto; }
        table.custom-grid-mode .custom-meta-line > td.frm { flex: 0 0 auto; }
        table.custom-grid-mode .custom-meta-line cite { font-style: normal; }
        /* 作者单元格里的时间在窄卡片里必须留在同一行，否则 meta 行会占三行高 */
        table.custom-grid-mode .custom-meta-line > td.by em,
        table.custom-grid-mode .custom-meta-line > td.by cite,
        table.custom-grid-mode .custom-meta-line > td.by cite a {
            display: inline !important;
            float: none !important;
            margin: 0 4px 0 0 !important;
            font-style: normal !important;
        }
        /* 标题换行，不撑破卡片 */
        table.custom-grid-mode > tbody[id^="normalthread_"] th a.xst,
        table.custom-grid-mode > tbody[id^="normalthread_"] th a[href*="thread-"] {
            white-space: normal !important;
            word-break: break-word;
            line-height: 1.45;
        }
        /* 卡片内的提取区 */
        table.custom-grid-mode .custom-extracted {
            padding-left: 0 !important;
            gap: 6px !important;
        }
        table.custom-grid-mode .custom-extracted > div {
            min-width: 0 !important;
        }
        table.custom-grid-mode .custom-extracted button {
            max-width: 100%;
        }
        /* 卡片内图片：多张时统一高度 + 自动换行，一行尽量铺满，竖图不会独占一行 */
        table.custom-grid-mode .custom-extracted img {
            width: auto !important;
            max-width: 100% !important;
            height: auto !important;
            object-fit: contain !important;
            border-radius: 4px;
            vertical-align: top;
        }
        /* 图片容器（纵向模式）：flex 流式排列；横向滚动模式仍保持单行 */
        .custom-img-wrap {
            display: flex;
            flex-wrap: wrap;
            gap: 6px;
            align-items: flex-start;
        }
        .custom-img-wrap.custom-img-scroll {
            display: block;
            flex-wrap: nowrap;
            white-space: nowrap;
            overflow-x: auto;
        }
        table.custom-grid-mode .custom-img-wrap img {
            display: block !important;
            margin: 0 !important;
        }
        /* 多图：统一高度（设置里的「图片显示高度」），竖图/横图都参与流式排列；
           只有一张图时不限高，保持原始尺寸 */
        .custom-img-wrap:not(.custom-img-scroll) img:not(:only-child) {
            max-height: var(--custom-img-h, 120px) !important;
            width: auto !important;
            height: auto !important;
            object-fit: contain !important;
        }
        /* 卡片标题吸顶：卡片内容（图片/链接）比屏幕还高时，向下滚动标题始终可见 */
        /* 提取出来的内容做成独立排版上下文：里面的图片加载/链接行增删只影响它自己，
           不再牵动整页重排（真实页面上单次全页排版要几百毫秒） */
        .custom-extracted {
            contain: content;
        }
        /* 单列 / 多列都用：标题容器吸顶（单列模式下 th 内的 div 同样可以 sticky） */
        .custom-card-head {
            position: sticky;            /* 由脚本探测顶部固定导航栏高度后写入，避免标题被导航栏压住 */
            top: var(--custom-sticky-top, 0px);
            z-index: 6;
            background: #fff;
            padding-bottom: 4px;
            /* 内容再多也不能把整屏占满：超出就区内滚动 */
            max-height: 65vh;
            overflow-y: auto;
            /* v15.45：这里原来还有一行 overscroll-behavior: contain，是排行榜「卡顿」的头号元凶。
               吸顶区带 overflow:auto 本身就是个滚动容器，哪怕里面没有任何可滚动的内容；
               contain 的意思是「滚轮落在我身上时不许把滚动传给页面」——
               于是鼠标停在卡片上（排行榜卡片几乎整张都是吸顶区）时滚轮纹丝不动，
               鼠标挪到卡片外的空白处才突然能滚，看起来就像页面卡死。
               这里保持默认 auto：吸顶区自己滚到底后，继续把滚动交给页面 */
            box-shadow: 0 4px 8px -6px rgba(0,0,0,0.35);
        }
        /* 关掉吸顶（设置里可关）：不再有 sticky 计算，也不再为每张卡片建滚动容器 */
        .custom-no-sticky .custom-card-head {
            position: static;
            max-height: none;
            overflow: visible;
            box-shadow: none;
        }
        /* ============ 排行榜页（misc.php?mod=ranklist）主列加宽 ============ */
        /* 站点给排行榜页写死了三处宽度：#wp / .ct2_a 是 2000px + 负 margin（横向溢出），
           .mn 是 800px（float:right），左边导航 .appl 只有 ~137px。
           结果内容列只占屏幕一半，右边一大片空白。这里只在这一页放开，其他页面不动。
           注意页头的 .hdc / #um 也是 .wp（class）写死 2000px，光改 #wp 仍会横向溢出。 */
        body.pg_ranklist .wp,
        body.pg_ranklist #wp,
        body.pg_ranklist #hd,
        body.pg_ranklist #nv,
        body.pg_ranklist .hdc,
        body.pg_ranklist .ct2_a {
            width: 100% !important;
            max-width: 100% !important;
            margin-right: 0 !important;
            box-sizing: border-box;
        }
        body.pg_ranklist #nv ul {
            width: 100% !important;
            max-width: 100% !important;
        }
        body.pg_ranklist .ct2_a {
            display: flex !important;
            flex-wrap: wrap;              /* 万一模板多出第三块（清除浮动等），换行而不是挤压主列 */
            align-items: flex-start;
            gap: 10px;
            padding: 0 10px;
        }
        body.pg_ranklist .ct2_a > .mn {
            flex: 1 1 auto;
            width: auto !important;
            max-width: none !important;
            min-width: 0;
            float: none !important;
            margin: 0 !important;
        }
        body.pg_ranklist .ct2_a > .appl {
            flex: 0 0 auto;
            order: -1;
            float: none !important;
        }
        /* .mn 里那几个写死 800px 的块（diy 区、版块块）也得跟着放开 */
        body.pg_ranklist .mn > .area,
        body.pg_ranklist .mn .area,
        body.pg_ranklist .mn .bm,
        body.pg_ranklist .mn .tl {
            width: 100% !important;
            max-width: 100% !important;
            box-sizing: border-box;
        }

        /* ============ 搜索页（search.php）卡片化 + 多列 ============ */
        /* 搜索页原始结果区自带固定 760px 宽度，卡片化后要放开到容器满宽，否则卡片全挤在左半屏 */
        div.slst.custom-search-grid {
            width: 100% !important;
            max-width: 100% !important;
            box-sizing: border-box;
        }
        div.slst.custom-search-grid > ul {
            display: flex;
            flex-wrap: wrap;
            align-items: flex-start;
            gap: 10px;
            margin: 0;
            padding: 0;
            list-style: none;
        }
        div.slst.custom-search-grid > ul > li.pbw.custom-search-card {
            flex: 0 0 calc((100% - (var(--custom-cols, 3) - 1) * 10px) / var(--custom-cols, 3));
            max-width: calc((100% - (var(--custom-cols, 3) - 1) * 10px) / var(--custom-cols, 3));
            box-sizing: border-box;
            margin: 0 !important;
            padding: 8px 10px;
            list-style: none;
            background: #fff;
            border: 1px solid #e3e6ea;
            border-radius: 8px;
            /* 同样不能用 overflow:hidden，否则卡片内的吸顶标题失效 */
            overflow: visible;
        }
        div.slst.custom-search-grid > ul > li.pbw.custom-search-card:hover {
            border-color: #c9d4e3;
            box-shadow: 0 2px 8px rgba(0,0,0,0.06);
        }
        /* 以下样式只在「多列开启」时生效，关掉开关就完全回到论坛原样（标题不再吸顶） */
        div.slst.custom-search-grid .custom-search-card h3.custom-search-head {
            position: sticky;
            top: var(--custom-sticky-top, 0px);
            z-index: 6;
            background: #fff;
            margin: 0 0 4px;
            padding-bottom: 4px;
            box-shadow: 0 4px 8px -6px rgba(0,0,0,0.35);
            font-weight: normal;
        }
        div.slst.custom-search-grid .custom-search-card.custom-no-sticky h3.custom-search-head {
            position: static;
            box-shadow: none;
        }
        /* 单列（设置里关掉「列表多列」）时同样吸顶：不做卡片化排版，只把标题钉在顶部，
           否则一屏只能看到一条搜索结果，翻起来很费劲 */
        div.slst > ul > li.pbw.custom-search-card h3.custom-search-head {
            position: sticky;
            top: var(--custom-sticky-top, 0px);
            z-index: 6;
            background: #fff;
            padding-bottom: 4px;
            box-shadow: 0 4px 8px -6px rgba(0,0,0,0.35);
        }
        div.slst > ul > li.pbw.custom-search-card.custom-no-sticky h3.custom-search-head {
            position: static;
            box-shadow: none;
        }
        div.slst.custom-search-grid .custom-search-card h3.custom-search-head a {
            font-size: var(--custom-title-fs, 18px) !important;
            line-height: 1.45 !important;
        }
        div.slst.custom-search-grid .custom-search-card p.xg1,
        div.slst.custom-search-grid .custom-search-card > p {
            font-size: 12px;
            margin: 2px 0;
        }
        .custom-search-card .custom-search-extracted img {
            max-width: 100% !important;
            height: auto !important;
            object-fit: contain !important;
        }
        /* 吸顶区字号由设置里的「标题字号」控制（--custom-title-fs），默认 18px */
        table.custom-grid-mode .custom-card-head a.xst,
        table.custom-grid-mode .custom-card-head a[href*="thread-"] {
            font-size: var(--custom-title-fs, 18px) !important;
            line-height: 1.45 !important;
        }
        table.custom-grid-mode .custom-card-head .custom-title-copy {
            font-size: calc(var(--custom-title-fs, 18px) - 5px) !important;
            line-height: 1.5 !important;
        }
        /* 标题后面的字号调节按钮（仅多列模式显示，单列下改了也看不出效果） */
        .custom-fs-btn {
            display: none;
            margin-left: 6px;
            padding: 1px 6px;
            font-size: 11px;
            line-height: 1.5;
            font-weight: bold;
            color: #495057;
            background: #fff;
            border: 1px solid #ced4da;
            border-radius: 3px;
            cursor: pointer;
            vertical-align: middle;
            user-select: none;
            white-space: nowrap;
        }
        table.custom-grid-mode .custom-fs-btn { display: inline-block; }
        .custom-fs-btn:hover { background: #e9ecef; border-color: #adb5bd; }
        /* 购买主题提示条（.locked），跟着标题一起吸顶 */
        .custom-buy-bar {
            display: flex;
            align-items: center;
            gap: 4px 6px;
            flex-wrap: wrap;
            margin: 4px 0 2px;
            padding: 4px 6px;
            background: #fff8e1;
            border: 1px solid #ffc107;
            border-radius: 4px;
            font-size: 12px;
            line-height: 1.4;
            color: #856404;
        }
        .custom-buy-bar .custom-buy-info {
            flex: 1 1 auto;
            min-width: 0;
            font-weight: bold;
            word-break: break-word;
        }
        .custom-buy-bar .custom-buy-btns {
            display: flex;
            gap: 4px;
            flex: 0 0 auto;
        }
        .custom-buy-bar button {
            flex: 0 0 auto;
            padding: 3px 9px;
            font-size: 12px;
            font-weight: bold;
            color: #fff;
            background: #e67e22;
            border: none;
            border-radius: 4px;
            cursor: pointer;
            white-space: nowrap;
            line-height: 1.35;
        }
        .custom-buy-bar button.custom-buy-record { background: #6c757d; }
        .custom-buy-bar button:hover { opacity: 0.88; }
        table.custom-grid-mode .custom-card-head .custom-viewed-tag {
            font-size: 12px;
        }
        /* 吸顶区里的操作按钮（收藏 / 链接面板）铺满卡片宽度 */
        table.custom-grid-mode .custom-card-head > [data-custom-sticky-part] {
            margin-left: 0 !important;
            margin-right: 0 !important;
            max-width: 100% !important;
        }
        /* 卡片变窄时按钮不能被压成竖排文字：允许换行，按钮本身不缩 */
        table.custom-grid-mode .custom-link-btn-row {
            flex-wrap: wrap !important;
        }
        table.custom-grid-mode .custom-link-btn-row > button {
            flex: 0 0 auto !important;
            white-space: nowrap !important;
            padding: 4px 10px !important;
            font-size: 12px !important;
        }
        table.custom-grid-mode .custom-link-row > button {
            flex: 0 0 auto !important;
            white-space: nowrap !important;
        }
        table.custom-grid-mode .custom-link-row > span {
            min-width: 0;
        }
        table.custom-grid-mode .custom-link-list {
            max-height: 110px;
        }
        /* 番号搜索条：钉着的标题下面一行（🏷 番号 + 论坛/115/双搜） */
        .custom-code-bar {
            display: flex;
            align-items: center;
            gap: 4px;
            flex-wrap: wrap;
            margin: 5px 0 2px;
            max-width: 100%;
            min-width: 0;
        }
        .custom-code-bar .custom-code-tag {
            flex: 0 0 auto;
            font-size: 12px;
            font-weight: bold;
            line-height: 1.35;
            color: #495057;
            background: #eef1f4;
            border: 1px solid #ced4da;
            border-radius: 4px;
            padding: 3px 7px;
            white-space: nowrap;
        }
        .custom-code-bar button:hover {
            opacity: 0.88;
        }
        table.custom-grid-mode .custom-card-head .custom-extracted,
        table.custom-grid-mode .custom-card-head > div {
            min-width: 0;
        }
        /* 高亮帖子的卡片底色是淡黄，吸顶标题要跟着变，否则会出现白色补丁 */
        table.custom-grid-mode > tbody.custom-highlight .custom-card-head {
            background: #fffacd;
        }
        /* 标题下方复制出来的纯文本（可选中复制，不可点击跳转） */
        .custom-title-copy {
            display: block;
            margin-top: 3px;
            padding: 2px 4px;
            font-size: 12px;
            line-height: 1.5;
            color: #555;
            background: #f7f8fa;
            border-left: 3px solid #dee2e6;
            border-radius: 2px;
            word-break: break-word;
            white-space: normal;
            user-select: text;
            -webkit-user-select: text;
            cursor: text;
        }
        table.custom-grid-mode .custom-title-copy {
            font-size: calc(var(--custom-title-fs, 18px) - 5px);
            margin-top: 3px;
        }
    `);
    bootMark('样式表+隐藏记录清理');

    const tooltip = document.createElement('div');
    tooltip.id = 'custom-hover-tooltip';
    document.body.appendChild(tooltip);
    bootMark('悬浮预览');

    // ================= 番号识别 + 搜索（划词弹窗 / 吸顶搜索条共用） =================
    // 从一段文本里提取「字母-数字」番号（JUQ-123 / SISS-123 / FC2-PPV-1234567）
    // 提取范围按"空格"为界：向前走到空格、向后走到空格；
    // 同一片段里粘连的中文和标点会被剥掉，所以 "test】JUQ-123 出test" 也能得到 "JUQ-123"
    const extractCode = (raw) => {
        const text = String(raw || '').replace(/[－—–]/g, '-');
        // 字母(2~8) - 数字(2~8)，数字后面不能再直接跟字母（排掉 HEVC-10bit 这类）
        const m = /[A-Za-z]{2,8}-\d{2,8}(?![A-Za-z])/.exec(text);
        if (!m) return '';
        let s = m.index;
        let e = m.index + m[0].length;
        // 向前/向后扩展到空格（只吃番号合法字符，遇到空格、中文、标点就停）
        while (s > 0 && /[A-Za-z0-9_-]/.test(text[s - 1])) s--;
        while (e < text.length && /[A-Za-z0-9_-]/.test(text[e])) e++;
        return text.slice(s, e).replace(/^[-_]+|[-_]+$/g, '');
    };

    const forumSearch = (text) => {
        const form = document.getElementById('scbar_form');
        const input = document.getElementById('scbar_txt');
        if (form && input) {
            input.value = text;
            form.submit();
        } else {
            window.open('/search.php?mod=forum&searchsubmit=yes&srchtxt=' + encodeURIComponent(text), '_blank');
        }
    };

    const search115 = (text) => {
        const url = 'https://115.com/?url=' + encodeURIComponent('/?aid=1&cid=0&old_cid=0&old_cid_name=%E6%A0%B9%E7%9B%AE%E5%BD%95&search_value=' + encodeURIComponent(text) + '&ct=file&ac=search&is_wl_tpl=1') + '&submode=wangpan&mode=search';
        GM_openInTab(url, { active: true });
    };

    const searchBoth = (text) => {
        forumSearch(text);
        setTimeout(() => search115(text), 500);
    };

    // ================= Toast 提示 =================
    const showToast = (msg, type = 'success') => {
        const toast = document.createElement('div');
        const bg = type === 'success' ? '#52c41a' : type === 'error' ? '#dc3545' : '#1890ff';
        toast.style.cssText = `position:fixed; bottom:80px; right:60px; z-index:300000; background:${bg}; color:#fff; padding:10px 18px; border-radius:6px; font-size:13px; font-weight:bold; box-shadow:0 4px 12px rgba(0,0,0,0.3); transition:opacity 0.5s; max-width:480px; word-break:break-word;`;
        toast.innerText = msg;
        document.body.appendChild(toast);
        // 日志类消息显示更久，方便阅读
        const delay = type === 'info' ? 4000 : 2500;
        setTimeout(() => { toast.style.opacity = '0'; }, delay);
        setTimeout(() => { toast.remove(); }, delay + 500);
    };

    // ================= 日志气泡：把 console / 面板日志直接弹到页面上 =================
    // 以前这些信息只在 F12 控制台或 115 面板里，用户看不到。这里统一弹成右下角气泡：
    // 相同内容 3 秒内去重、队列每 180ms 放一条、同屏最多 5 条、6 秒自动消失、点一下立刻关
    const LOG_BUBBLE_MAX = 5;
    const LOG_BUBBLE_TTL = 6000;
    const LOG_BUBBLE_DEDUP_MS = 3000;
    let _logBubbleHost = null;
    const _logBubbleQueue = [];
    const _logBubbleSeen = new Map();
    let _logBubbleDraining = false;

    const LOG_BUBBLE_STYLE = {
        log:   { bg: '#343a40', icon: 'ℹ️' },
        info:  { bg: '#0d6efd', icon: 'ℹ️' },
        warn:  { bg: '#e67e22', icon: '⚠️' },
        error: { bg: '#dc3545', icon: '❌' },
        panel: { bg: '#495057', icon: '📋' },
    };

    const ensureLogBubbleHost = () => {
        if (_logBubbleHost && _logBubbleHost.isConnected) return _logBubbleHost;
        const host = document.createElement('div');
        host.id = 'custom-log-bubbles';
        host.style.cssText = 'position:fixed; left:12px; bottom:20px; z-index:299000; display:flex; '
            + 'flex-direction:column; align-items:flex-start; gap:6px; max-width:min(380px,46vw); pointer-events:none;';
        (document.body || document.documentElement).appendChild(host);
        _logBubbleHost = host;
        return host;
    };

    const removeLogBubble = (el) => {
        if (!el || !el.isConnected) return;
        el.style.opacity = '0';
        el.style.transform = 'translateY(6px)';
        setTimeout(() => el.remove(), 220);
    };

    const showLogBubble = (text, level) => {
        const host = ensureLogBubbleHost();
        const st = LOG_BUBBLE_STYLE[level] || LOG_BUBBLE_STYLE.log;
        const el = document.createElement('div');
        el.className = 'custom-log-bubble';
        el.style.cssText = 'pointer-events:auto; cursor:pointer; max-width:100%; background:' + st.bg
            + '; color:#fff; font-size:12px; line-height:1.5; padding:7px 10px; border-radius:6px;'
            + 'box-shadow:0 3px 10px rgba(0,0,0,.28); word-break:break-word; white-space:pre-wrap;'
            + 'opacity:0; transform:translateY(6px); transition:opacity .2s, transform .2s;';
        el.textContent = st.icon + ' ' + text;
        el.title = '点击关闭这条日志';
        el.onclick = () => removeLogBubble(el);
        host.appendChild(el);
        while (host.children.length > LOG_BUBBLE_MAX) removeLogBubble(host.firstElementChild);
        requestAnimationFrame(() => { el.style.opacity = '1'; el.style.transform = 'none'; });
        setTimeout(() => removeLogBubble(el), LOG_BUBBLE_TTL);
    };

    const drainLogBubbles = () => {
        if (_logBubbleDraining) return;
        _logBubbleDraining = true;
        const step = () => {
            const item = _logBubbleQueue.shift();
            if (!item) { _logBubbleDraining = false; return; }
            showLogBubble(item.text, item.level);
            setTimeout(step, 180);
        };
        step();
    };

    // ================= 日志落盘：直接写本地文件（卡顿时控制台打不开也能事后看） =================
    // 用 File System Access API：用户选一次桌面文件，之后持续追加；句柄存 IndexedDB，刷新后尽量复用。
    // 写入是异步的，不占主线程；写失败只记录状态，绝不影响页面。
    let _logFileHandle = null;
    const _logFileBuf = [];
    let _logFileTimer = 0;
    let _logFileSize = 0;
    let _logFileStatus = '';

    const _logDb = () => new Promise((res, rej) => {
        const req = indexedDB.open('custom_userscript_log', 1);
        req.onupgradeneeded = () => { try { req.result.createObjectStore('kv'); } catch (e) {} };
        req.onsuccess = () => res(req.result);
        req.onerror = () => rej(req.error);
    });
    const _logDbGet = async (k) => {
        try {
            const db = await _logDb();
            return await new Promise((res, rej) => {
                const r = db.transaction('kv', 'readonly').objectStore('kv').get(k);
                r.onsuccess = () => res(r.result);
                r.onerror = () => rej(r.error);
            });
        } catch (e) { return null; }
    };
    const _logDbSet = async (k, v) => {
        try {
            const db = await _logDb();
            return await new Promise((res, rej) => {
                const r = db.transaction('kv', 'readwrite').objectStore('kv').put(v, k);
                r.onsuccess = () => res(true);
                r.onerror = () => rej(r.error);
            });
        } catch (e) { return false; }
    };

    const _flushLogFile = async () => {
        if (!_logFileHandle || _logFileBuf.length === 0) return;
        const text = _logFileBuf.splice(0, _logFileBuf.length).join('\n') + '\n';
        try {
            let perm = await _logFileHandle.queryPermission({ mode: 'readwrite' });
            if (perm !== 'granted') perm = await _logFileHandle.requestPermission({ mode: 'readwrite' });
            if (perm !== 'granted') { _logFileStatus = '需要授权'; return; }
            const w = await _logFileHandle.createWritable({ keepExistingData: true });
            await w.seek(_logFileSize);
            await w.write(text);
            await w.close();
            _logFileSize += new Blob([text]).size;
            _logFileStatus = '写入中';
        } catch (e) {
            _logFileStatus = '写入失败：' + (e && e.message ? e.message : e);
        }
    };

    // ---- 本地日志服务（推荐）：双击桌面「启动日志服务.bat」，由它创建并追加桌面文件 ----
    const LOG_SERVER = 'http://127.0.0.1:9527';
    let _logSrvOk = false;
    const _logSrvBuf = [];
    let _logSrvTimer = 0;

    const _postLogSrv = (text) => {
        try {
            GM_xmlhttpRequest({
                method: 'POST',
                url: LOG_SERVER + '/log',
                data: text,
                headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
                timeout: 4000,
                onerror: () => { _logSrvOk = false; },
                ontimeout: () => { _logSrvOk = false; }
            });
        } catch (e) { _logSrvOk = false; }
    };

    const _flushLogSrv = () => {
        if (!_logSrvOk || _logSrvBuf.length === 0) return;
        _postLogSrv(_logSrvBuf.splice(0, _logSrvBuf.length).join('\n') + '\n');
    };

    const probeLogServer = () => new Promise((res) => {
        try {
            GM_xmlhttpRequest({
                method: 'GET',
                url: LOG_SERVER + '/ping',
                timeout: 1200,
                onload: (r) => {
                    _logSrvOk = (r && r.status === 200);
                    if (_logSrvOk) _flushLogSrv();   // 把连上之前积压的打点补发出去
                    res(_logSrvOk);
                },
                onerror: () => { _logSrvOk = false; res(false); },
                ontimeout: () => { _logSrvOk = false; res(false); }
            });
        } catch (e) { _logSrvOk = false; res(false); }
    });

    const logToFile = (text) => {
        const t = new Date().toTimeString().slice(0, 8);
        const lines = String(text == null ? '' : text).split('\n')
            .filter(l => l.trim().length > 0)
            .map(l => '[' + t + '] ' + l)
            .join('\n');
        if (!lines) return;

        // 一律先进缓冲：初始化阶段的打点（wrapRanklistRows / initNodes / applyListColumns）
        // 往往发生在 probe 成功之前，直接丢弃会丢掉最关键的启动数据
        _logSrvBuf.push(lines);
        if (_logSrvBuf.length > 4000) _logSrvBuf.splice(0, _logSrvBuf.length - 4000);

        // 连上了就发（没连上就等 probe 成功后一起补发）
        if (_logSrvOk) {
            if (_logSrvTimer) return;
            _logSrvTimer = setTimeout(() => { _logSrvTimer = 0; _flushLogSrv(); }, 500);
            return;
        }

        // 退路：File System Access 选的句柄
        if (!_logFileHandle) return;
        _logFileBuf.push(lines);
        if (_logFileBuf.length > 4000) _logFileBuf.splice(0, _logFileBuf.length - 4000);
        if (_logFileTimer) return;
        _logFileTimer = setTimeout(() => { _logFileTimer = 0; _flushLogFile(); }, 500);
    };

    // 性能打点：只进文件，不弹气泡（免得刷屏）
    const perfMark = (label, extra) => {
        // 不看 _logSrvOk：启动阶段的打点发生在探测日志服务之前，那时它一定是 false，
        // 之前在这里直接 return，结果最关键的 wrapRanklistRows / initNodes / applyListColumns
        // 三条打点从来没写进过日志文件（logToFile 自己会先缓冲、连上后补发）
        logToFile('[PERF] ' + label + (extra ? ' ' + extra : '') + ' @' + Math.round(performance.now()) + 'ms');
    };

    // ================= 卡死检测（v15.47） =================
    // 主线程一旦卡死，页面里的任何代码都跑不了，日志也就断了：上一版日志停在「23:34:27 第 5.2 秒」，
    // 之后 3 分钟一个字都没有，完全看不出卡在哪一行。
    // 这里开一个 Web Worker（另一个线程）：主线程每 500ms 给它发一次「当前在做什么」，
    // 主线程超过 3 秒没发，Worker 就自己把「最后进度」直接 POST 给日志服务，不经过主线程。
    let _watchdogWorker = null;
    let _watchdogState = '未启动';
    let _hbLabel = '脚本启动';
    let _hbSeq = 0;
    let _hbLastTick = performance.now();
    const _shortUrl = (u) => { const s = String(u || ''); const m = s.match(/tid=(\d+)/) || s.match(/thread-(\d+)/); return m ? 'tid=' + m[1] : s.slice(-40); };
    const progress = (label) => {
        if (label !== _hbLabel) _hbSeq++;          // 步号只在进度变化时 +1，日志里的「第 N 步」才有意义
        _hbLabel = label;
        if (_watchdogWorker) { try { _watchdogWorker.postMessage({ seq: _hbSeq, label }); } catch (e) {} }
    };
    try {
        const _logUrl = String(GM_getValue('custom_log_server_url', '') || 'http://127.0.0.1:9527') + '/log';
        const _wdSrc =
            "var last=Date.now(), seq=0, label='', reported=-5000;" +
            "function stamp(){ var d=new Date(); function p(n){return (n<10?'0':'')+n;} return '['+p(d.getHours())+':'+p(d.getMinutes())+':'+p(d.getSeconds())+'] '; }" +
            "function report(txt){ try { fetch(" + JSON.stringify(_logUrl) + ", { method:'POST', headers:{'Content-Type':'text/plain;charset=UTF-8'}, body: stamp() + txt + '\\n' }).catch(function(){}); } catch(e){} }" +
            "onmessage = function(e){ var idle = Date.now()-last; last=Date.now(); seq=e.data.seq; label=e.data.label; if (e.data.extra) label += ' ' + e.data.extra; if (reported > 0) { report('[卡死检测] 主线程恢复响应，刚才卡了 ' + Math.round(idle/1000) + ' 秒'); reported=0; } };" +
            "setInterval(function(){ var idle=Date.now()-last; if (idle>3000 && idle-reported>5000) { reported=idle; report('[卡死检测] 主线程已经 ' + Math.round(idle/1000) + ' 秒没有响应。卡住前最后进度: ' + label + '（第 ' + seq + ' 步）'); } }, 1000);";
        _watchdogWorker = new Worker(URL.createObjectURL(new Blob([_wdSrc], { type: 'text/javascript' })));
        _watchdogWorker.onerror = () => { _watchdogState = '不可用（Worker 报错）'; _watchdogWorker = null; };
        _watchdogState = '运行中';
        // 主线程这边每 200ms 心跳一次（越密越能定位到「卡死前一瞬间」）；醒来发现刚才断了很久，也记一笔。
        // 每 5 秒附带一次页面规模（元素数 / 文档高度），卡死时 Worker 会把它写进日志
        let _hbExtra = '';
        let _extraTick = 0;
        setInterval(() => {
            const now = performance.now();
            const gap = now - _hbLastTick;
            _hbLastTick = now;
            if (gap > 3000) logToFile('[卡死检测] 主线程刚才无响应 ' + Math.round(gap / 1000) + ' 秒，卡住前最后进度: ' + _hbLabel);
            if (++_extraTick % 25 === 0) {
                try {
                    const _doms = document.getElementsByTagName('*').length;
                    _hbExtra = '元素数=' + _doms +
                        ' 图片=' + document.images.length +
                        ' 文档高=' + Math.round(document.documentElement.scrollHeight / 100) / 10 + 'kpx' +
                        ' 站点验证脚本=' + (document.querySelector('script[src*="challenge-platform"], iframe[src*="challenge-platform"], #challenge-form, .cf-browser-verification') ? '有' : '无');
                } catch (e) { _hbExtra = ''; }
            }
            if (_watchdogWorker) { try { _watchdogWorker.postMessage({ seq: _hbSeq, label: _hbLabel, extra: _hbExtra }); } catch (e) {} }
        }, 200);
    } catch (e) {
        _watchdogState = '不可用（' + (e && e.message) + '）';
        _watchdogWorker = null;
    }
    // 控制台里可以看一眼卡死检测的状态和当前进度
    try { window.__customDiag = () => ({ 卡死检测: _watchdogState, 当前进度: _hbLabel, 步号: _hbSeq, 版本: SCRIPT_VERSION }); } catch (e) {}

    // ================= 卡顿归因（v15.45） =================
    // 旧版只报「主线程被占用 xxx ms」，看不出是谁占的：本脚本、浏览器排版、站点脚本还是别的扩展。
    // 这里换成 Long Animation Frames API（Chrome 123+）：每个超过 50ms 的帧都会带出
    //   ① 帧里跑过哪些脚本（函数名 / 地址 / 耗时 / 由谁触发）
    //   ② 帧末尾有多少时间花在样式重算 + 布局上
    // 再配合本脚本自己打的「执行段」，一条长帧就能拆成：本脚本 JS / 浏览器排版 / 其他脚本。
    const SCRIPT_VERSION = '15.52';
    const _perfSpans = [];                       // 最近的执行段 {label, t0, t1}（已结束的）
    const _spanStack = [];
    const _spanStart = (label) => { const s = { label, t0: performance.now() }; _spanStack.push(s); progress(label); return s; };
    const _spanEnd = (s) => {
        if (!s) return;
        // 嵌套的执行段：里层结束时回到外层（还在提取流程里就别显示成「空闲」）。按对象找，执行段的 label 中途可能被改名
        const _i = _spanStack.lastIndexOf(s);
        if (_i >= 0) _spanStack.splice(_i, 1);
        progress(_spanStack.length ? _spanStack[_spanStack.length - 1] : '空闲（刚完成: ' + s.label + '）');
        s.t1 = performance.now();
        _perfSpans.push(s);
        if (_perfSpans.length > 120) _perfSpans.shift();
    };
    const _pageTag = () => {
        try {
            const p = location.pathname + location.search;
            return p.length > 70 ? p.slice(0, 70) + '…' : p;
        } catch (e) { return '?'; }
    };
    const _ctxCounts = () =>
        '卡片=' + document.querySelectorAll('tbody[id^="normalthread_"]').length +
        ' 已处理=' + document.querySelectorAll('tbody[data-custom-processed]').length +
        ' 队列=' + (typeof _nodeQueue !== 'undefined' ? _nodeQueue.length : '?') +
        ' 元素=' + document.getElementsByTagName('*').length +
        ' 图片=' + document.images.length;
    const _r1 = (n) => Math.round(n);
    let _attrSeq = 0;
    let _attrMode = '不支持（浏览器太旧）';
    // longtask：任务一结束就上报，时间准、不依赖后续有没有渲染帧；LOAF：要等这一帧渲染完才出，但带脚本归属。
    // 两者配对：长任务先记下，最多等 1.5 秒让对应的 LOAF 帧来「认领」；等不到就按纯长任务先报，免得日志迟迟不出
    const _pendingTasks = [];                   // {s0, s1, ts, done}
    const _loafEntries = [];                    // 最近收到的 LOAF 帧
    let _attrDrainTimer = 0;
    const _reportLongFrame = (en) => {
        // en：LOAF 帧；null = 只有 longtask、没等到帧归属
        const isLoaf = !!en;
        const dur = isLoaf ? en.duration : 0;
        if (_attrSeq >= 120 && dur < 500) return;          // 刷屏保护：超过 120 条后只记 500ms 以上的
        const open = _pendingTasks.filter(p => !p.done);
        const covered = isLoaf ? open.filter(p => p.s0 < en.startTime + dur && p.s1 > en.startTime) : [];
        const t0 = isLoaf ? en.startTime : (covered.length || open.length ? Math.min.apply(null, (covered.length ? covered : open).map(p => p.s0)) : NaN);
        const t1 = isLoaf ? en.startTime + dur : (covered.length || open.length ? Math.max.apply(null, (covered.length ? covered : open).map(p => p.s1)) : NaN);
        if (!isFinite(t0) || !isFinite(t1)) return;
        _attrSeq++;
        (covered.length ? covered : open).forEach(p => { p.done = true; });
        const head = '[卡顿归因#' + _attrSeq + '] v' + SCRIPT_VERSION + ' ' + _pageTag() + ' | ' +
            (isLoaf ? _r1(dur) + 'ms 的帧' : '长任务 ' + _r1(t1 - t0) + 'ms') + ' @' + _r1(t0) + 'ms' +
            (isLoaf && covered.length ? '（含 ' + covered.length + ' 个长任务，合计 ' + _r1(covered.reduce((a, p) => a + (p.s1 - p.s0), 0)) + 'ms）' : '') +
            ' | ' + _ctxCounts() + (document.hidden ? ' | 后台标签' : '');
        const lines = [];
        if (isLoaf) {
            // ① 帧内跑过哪些脚本（函数名 / 地址 / 耗时 / 由谁触发）。地址为空的多半是跨域脚本或浏览器内部
            const sc = (en.scripts || []).map(x =>
                (x.sourceFunctionName || '(匿名)') +
                (x.sourceURL ? ' @' + String(x.sourceURL).split('/').pop().slice(0, 48) : '') +
                ' ' + _r1(x.duration) + 'ms' +
                (x.forcedStyleAndLayoutDuration >= 1 ? '(其中强制排版' + _r1(x.forcedStyleAndLayoutDuration) + 'ms)' : '') +
                ' <' + String(x.invoker || x.invokerType || '?').slice(0, 60) + '>');
            lines.push('帧内脚本(' + sc.length + '): ' + (sc.length ? sc.join(' ; ') : '无'));
            // ② 帧末尾的样式重算 + 布局（styleAndLayoutStart 是绝对时间戳，0 = 本帧没排版）
            let renderMs = 0;
            if (en.styleAndLayoutStart > 0 && t1 > en.styleAndLayoutStart) renderMs = Math.max(0, t1 - Math.max(t0, en.styleAndLayoutStart));
            lines.push('样式重算+布局≈' + _r1(renderMs) + 'ms，阻塞输入≈' + _r1(en.blockingDuration || 0) + 'ms');
        } else {
            lines.push('（这一帧的渲染归属还没出来，先按长任务记录）');
        }
        // ③ 本脚本自己的执行段
        const ours = _perfSpans.filter(sp => sp.t1 != null && sp.t1 > t0 && sp.t0 < t1)
            .map(sp => sp.label + ' ' + _r1(Math.min(sp.t1, t1) - Math.max(sp.t0, t0)) + 'ms');
        if (_tBootEnd > t0 && _tBoot0 < t1) {
            ours.unshift('脚本同步启动 ' + _r1(Math.min(_tBootEnd, t1) - Math.max(_tBoot0, t0)) + 'ms');
        }
        lines.push('本脚本执行段: ' + (ours.length ? ours.join(' ; ') : '无 → 这段时间不在本脚本代码里（浏览器排版 / 站点脚本 / 其他扩展）'));
        logToFile([head].concat(lines.map(l => '    ' + l)).join('\n'));
        if (t1 - t0 >= 300) console.warn(head + '\n' + lines.map(l => '    ' + l).join('\n'));
    };
    const _attrDrain = () => {
        _attrDrainTimer = 0;
        const now = performance.now();
        // 先让 LOAF 帧认领落在它里面的长任务（帧归属比纯长任务信息多）
        while (_loafEntries.length) {
            const en = _loafEntries.shift();
            if (!en._reported) { en._reported = true; _reportLongFrame(en); }
        }
        // 等不到帧归属、已经放了 1.5 秒的长任务：按「纯长任务」报掉
        if (_pendingTasks.some(p => !p.done && now - p.ts >= 1500)) _reportLongFrame(null);
    };
    const _attrSchedule = (delay) => {
        if (_attrDrainTimer) clearTimeout(_attrDrainTimer);
        _attrDrainTimer = setTimeout(_attrDrain, delay);
    };
    try {
        if (window.PerformanceObserver) {
            new PerformanceObserver((list) => {
                list.getEntries().forEach(en => {
                    if (en.duration < 100) return;
                    _pendingTasks.push({ s0: en.startTime, s1: en.startTime + en.duration, ts: performance.now(), done: false });
                    if (_pendingTasks.length > 12) _pendingTasks.shift();
                    _attrSchedule(1500);                       // 给 LOAF 留时间来认领
                });
            }).observe({ entryTypes: ['longtask'] });
            if (PerformanceObserver.supportedEntryTypes && PerformanceObserver.supportedEntryTypes.indexOf('long-animation-frame') >= 0) {
                _attrMode = 'longtask + Long Animation Frames（帧内脚本归属）';
                new PerformanceObserver((list) => {
                    list.getEntries().forEach(en => {
                        if (en.duration < 100) return;
                        _loafEntries.push(en);
                        if (_loafEntries.length > 12) _loafEntries.shift();
                    });
                    _attrSchedule(50);
                }).observe({ entryTypes: ['long-animation-frame'] });
            } else {
                _attrMode = 'longtask（浏览器太旧，无脚本归属）';
            }
        }
    } catch (e) {}

    const pickLogFile = async () => {
        if (!window.showSaveFilePicker) {
            showToast('当前浏览器不支持写本地文件，请用 Chrome / Edge', 'error');
            return false;
        }
        try {
            const handle = await window.showSaveFilePicker({
                suggestedName: 'userscript-log.txt',
                startIn: 'desktop',
                types: [{ description: '日志文件', accept: { 'text/plain': ['.txt', '.log'] } }]
            });
            _logFileHandle = handle;
            _logFileSize = 0;
            try { _logFileSize = (await handle.getFile()).size; } catch (e) {}
            await _logDbSet('logFile', handle);
            logToFile('===== 日志开始 ' + new Date().toLocaleString() + ' =====');
            logToFile('URL: ' + location.href);
            logToFile('UA: ' + navigator.userAgent);
            logToFile('cards: ' + document.querySelectorAll('tbody[id^="normalthread_"]').length);
            showToast('✅ 日志已写入：' + handle.name, 'success');
            return true;
        } catch (e) {
            return false;
        }
    };

    const stopLogFile = async () => {
        await _flushLogFile();
        _logFileHandle = null;
        _logFileStatus = '';
        await _logDbSet('logFile', null);
        showToast('已停止写日志文件', 'info');
    };

    const restoreLogFile = async () => {
        try {
            const h = await _logDbGet('logFile');
            if (!h) return;
            const perm = await h.queryPermission({ mode: 'readwrite' });
            _logFileHandle = h;
            try { _logFileSize = (await h.getFile()).size; } catch (e) {}
            if (perm === 'granted') {
                logToFile('===== 日志继续 ' + new Date().toLocaleString() + ' =====');
            } else {
                _logFileStatus = '需要授权';
            }
        } catch (e) {}
    };

    const pushLogBubble = (text, level = 'log') => {
        // 不管气泡开没开，都往日志文件里写一份
        logToFile((level === 'panel' ? '' : '[' + level + '] ') + String(text == null ? '' : text));
        if (!STATE.logBubble) return;
        let t = String(text == null ? '' : text).replace(/[ \t]+/g, ' ').trim();
        if (!t) return;
        // 逐条进度（"[3/20] ✅ ..."）刷屏意义不大，合并成一条汇总
        if (/^\[\d+\/\d+\]/.test(t)) return;
        if (t.length > 180) t = t.slice(0, 180) + '…';
        const key = level + '|' + t;
        const now = Date.now();
        if (now - (_logBubbleSeen.get(key) || 0) < LOG_BUBBLE_DEDUP_MS) return;
        _logBubbleSeen.set(key, now);
        if (_logBubbleSeen.size > 400) _logBubbleSeen.clear();
        _logBubbleQueue.push({ text: t, level });
        if (_logBubbleQueue.length > 40) _logBubbleQueue.splice(0, _logBubbleQueue.length - 40);
        drainLogBubbles();
    };

    // console 桥接：原输出照旧写控制台，同时弹气泡
    (function _bridgeConsoleToBubbles() {
        ['log', 'info', 'warn', 'error'].forEach(level => {
            const orig = console[level] ? console[level].bind(console) : function () {};
            console[level] = function (...args) {
                try { orig(...args); } catch (e) {}
                try {
                    if (!STATE.logBubble) return;
                    const txt = args.map(a => {
                        if (typeof a === 'string') return a;
                        if (a instanceof Error) return a.message;
                        if (a === null || a === undefined) return String(a);
                        if (typeof a === 'object') {
                            try { return JSON.stringify(a); } catch (e) { return String(a); }
                        }
                        return String(a);
                    }).join(' ');
                    pushLogBubble(txt, level);
                } catch (e) { /* 气泡本身出错不能影响页面 */ }
            };
        });
    })();

    // 持久化 Toast：手动关闭 + 可复制，用于 Gist 备份等关键操作反馈
    let _persistentToastStack = 0;
    const showPersistentToast = (msg, type = 'success') => {
        const bg = type === 'success' ? '#52c41a' : type === 'error' ? '#dc3545' : '#1890ff';
        const icon = type === 'success' ? '✅' : type === 'error' ? '❌' : 'ℹ️';
        const toast = document.createElement('div');
        toast.className = 'custom-persistent-toast';
        toast.style.background = bg;
        // 安全构建 DOM，避免 msg 中的 HTML 破坏结构
        const msgSpan = document.createElement('span');
        msgSpan.className = 'pt-msg';
        msgSpan.textContent = icon + ' ' + msg;
        toast.appendChild(msgSpan);

        const copyBtn = document.createElement('button');
        copyBtn.className = 'pt-btn pt-copy-btn';
        copyBtn.title = '复制消息内容';
        copyBtn.style.background = 'transparent';
        copyBtn.textContent = '📋';
        toast.appendChild(copyBtn);

        const closeBtn = document.createElement('button');
        closeBtn.className = 'pt-btn pt-close-btn';
        closeBtn.title = '关闭';
        closeBtn.style.background = 'transparent';
        closeBtn.textContent = '✕';
        toast.appendChild(closeBtn);

        // 多个消息自动错位
        _persistentToastStack++;
        const offset = (_persistentToastStack - 1) * 8;
        toast.style.bottom = (80 + offset) + 'px';
        toast.style.right = (60 + offset) + 'px';

        // 复制按钮
        copyBtn.onclick = (e) => {
            e.stopPropagation();
            navigator.clipboard.writeText(msg).then(() => showToast('已复制', 'success'));
        };
        // 关闭按钮
        const closeToast = () => {
            _persistentToastStack--;
            toast.style.opacity = '0';
            setTimeout(() => toast.remove(), 300);
        };
        closeBtn.onclick = (e) => {
            e.stopPropagation();
            closeToast();
        };
        // 点击消息区域也能关闭
        toast.addEventListener('click', (e) => {
            if (e.target === toast || e.target.classList.contains('pt-msg')) closeToast();
        });
        document.body.appendChild(toast);
        return toast;
    };

    // ================= 图片灯箱预览 =================
    let lbImages = [];
    let lbIndex = 0;
    let lightbox = null;
    let lbImg = null;
    let lbCounter = null;

    const openLightbox = (srcList, startIndex) => {
        lbImages = srcList;
        lbIndex = startIndex;
        if (!lightbox) {
            lightbox = document.createElement('div');
            lightbox.id = 'custom-img-lightbox';
            lightbox.style.display = 'none';
            lightbox.innerHTML = `
                <div class="custom-lb-zone custom-lb-zone-left"><span class="custom-lb-zone-label">◀ 上一张</span></div>
                <div class="custom-lb-zone custom-lb-zone-center"><span class="custom-lb-zone-label">✕ 关闭</span></div>
                <div class="custom-lb-zone custom-lb-zone-right"><span class="custom-lb-zone-label">下一张 ▶</span></div>
                <span class="custom-lb-counter"></span>
                <img>
            `;
            document.body.appendChild(lightbox);
            lbImg = lightbox.querySelector('img');
            lbCounter = lightbox.querySelector('.custom-lb-counter');
            lightbox.querySelector('.custom-lb-zone-left').addEventListener('click', () => navigateLightbox(-1));
            lightbox.querySelector('.custom-lb-zone-center').addEventListener('click', closeLightbox);
            lightbox.querySelector('.custom-lb-zone-right').addEventListener('click', () => navigateLightbox(1));
        }
        updateLightbox();
        lightbox.style.display = 'flex';
    };

    const closeLightbox = () => { if (lightbox) lightbox.style.display = 'none'; };

    const updateLightbox = () => {
        lbImg.src = lbImages[lbIndex];
        lbCounter.innerText = (lbIndex + 1) + ' / ' + lbImages.length;
        // 动态更新区域宽度
        const ratio = STATE.lightboxCenterRatio || 33;
        const side = ((100 - ratio) / 2);
        const leftZone = lightbox.querySelector('.custom-lb-zone-left');
        const centerZone = lightbox.querySelector('.custom-lb-zone-center');
        const rightZone = lightbox.querySelector('.custom-lb-zone-right');
        if (leftZone) { leftZone.style.width = side + '%'; leftZone.style.left = '0'; }
        if (centerZone) { centerZone.style.width = ratio + '%'; centerZone.style.left = side + '%'; }
        if (rightZone) { rightZone.style.width = side + '%'; rightZone.style.left = (side + ratio) + '%'; }
    };

    const navigateLightbox = (dir) => {
        lbIndex = (lbIndex + dir + lbImages.length) % lbImages.length;
        updateLightbox();
    };

    document.addEventListener('keydown', (e) => {
        if (!lightbox || lightbox.style.display !== 'flex') return;
        if (e.key === 'Escape') closeLightbox();
        if (e.key === 'ArrowLeft') navigateLightbox(-1);
        if (e.key === 'ArrowRight') navigateLightbox(1);
    });

    // ================= 核心功能函数 =================
    // 统一找「帖子标题链接」：forumdisplay 是 a.xst / 伪静态 thread-xxx，
    // 排行榜（misc.php?mod=ranklist）是 th > a[href*=viewthread]，两者都得认
    const findTitleLink = (scope) => {
        if (!scope) return null;
        return scope.querySelector('a.xst')
            || scope.querySelector('th a[href*="viewthread"]')
            || scope.querySelector('th a[href*="thread-"]')
            || scope.querySelector('a[href*="viewthread"]');
    };

    const addViewedTag = (linkNode) => {
        if (linkNode && !linkNode.parentNode.querySelector('.custom-viewed-tag')) {
            const tag = document.createElement('span');
            tag.className = 'custom-viewed-tag';
            tag.innerText = '已浏览';
            linkNode.parentNode.appendChild(tag);
        }
    };

    // 只解析首楼：排行榜/一键提取取回来的都是整帖 HTML，热门帖动辄几百楼、几 MB，
    // 整页 DOMParser 一次就是几百毫秒（实测排行榜上单次 397ms，100 个帖子连续做，页面全程点不动）。
    // 需要的东西全在首楼里，所以先用正则找到第一个 id="post_数字" 到第二个之间的片段，
    // 只把这几 KB 交给 DOMParser；找不到片段或片段里解析不出首楼时，退回整页解析。
    const _parseThreadDoc = (html) => {
        progress('解析帖子 HTML ' + Math.round(html.length / 1024) + 'KB');
        const t0 = performance.now();
        let doc = null, fragBytes = 0;
        const re = /id=["']post_\d+["']/g;
        const m1 = re.exec(html);
        if (m1) {
            const m2 = re.exec(html);
            const start = Math.max(0, m1.index - 200);
            const end = m2 ? m2.index : Math.min(html.length, m1.index + 2000000);
            const frag = html.slice(start, end);
            const d = new DOMParser().parseFromString(frag, 'text/html');
            // 片段里得能认出首楼正文（.t_f）才算切对了，否则退回整页解析
            if (d.querySelector('div[id^="post_"] .t_f') || d.querySelector('div[id^="post_"] .pcb')) { doc = d; fragBytes = frag.length; }
        }
        const sliced = !!doc;
        if (!doc) doc = new DOMParser().parseFromString(html, 'text/html');
        _parseStats.n++;
        _parseStats.rawKB += html.length >> 10;
        _parseStats.fragKB += (sliced ? fragBytes : html.length) >> 10;
        _parseStats.ms += performance.now() - t0;
        _parseStats.failed += sliced ? 0 : 1;
        if (_parseStats.n % 20 === 0) {
            perfMark('解析帖子', '已解析 ' + _parseStats.n + ' 帖：原文合计 ' + _parseStats.rawKB + 'KB，实际解析 ' + _parseStats.fragKB +
                'KB，解析累计 ' + Math.round(_parseStats.ms) + 'ms（退回整页 ' + _parseStats.failed + ' 次）');
        }
        return { doc, sliced };
    };
    const _parseStats = { n: 0, rawKB: 0, fragKB: 0, ms: 0, failed: 0 };
    const _fetchStats = { n: 0, lastStatus: 0, warned: 0 };
    let _fetchFailStreak = 0;      // 连续「返回内容里没有首楼」的次数（WAF/登录页/404 的特征）
    const fetchFailStreak = () => _fetchFailStreak;
    const _fetchThreadDataRaw = async (url) => {
        progress('抓取帖子页 ' + _shortUrl(url));
        if (STATE.threadCache[url]) return STATE.threadCache[url];
        try {
            const response = await fetch(url);
            const html = await response.text();
            // 记录每个抓取的状态：不是 200、或被重定向到别的地址，基本就是被站点拦了（WAF 验证页/登录页）
            _fetchStats.n++;
            _fetchStats.lastStatus = response.status;
            if (response.status !== 200) {
                if (!_fetchStats.warned || Date.now() - _fetchStats.warned > 5000) {
                    _fetchStats.warned = Date.now();
                    logToFile('[抓取异常] HTTP ' + response.status + ' ' + _shortUrl(url) + '（最终地址 ' + String(response.url || '').slice(-60) + '）');
                }
            } else if (response.redirected && response.url && response.url.indexOf('challenge') >= 0) {
                logToFile('[抓取异常] 被重定向到验证页: ' + String(response.url).slice(-80));
            }
            const { doc, sliced } = _parseThreadDoc(html);
            const firstPost = doc.querySelector(sliced ? 'div[id^="post_"]' : '#postlist > div[id^="post_"]');
            if (!firstPost) {
                // 没找到首楼：多半不是帖子页（WAF 访问验证页 / 登录页 / 404），把特征记下来。
                // 连续几次出现就说明站点已经在拦这些请求了，继续刷只会更严重
                _fetchFailStreak++;
                const head = html.slice(0, 400).replace(/\s+/g, ' ');
                logToFile('[抓取异常] ' + _shortUrl(url) + ' 返回 ' + Math.round(html.length / 1024) + 'KB 但找不到首楼' +
                    '（连续 ' + _fetchFailStreak + ' 次）。开头: ' + head.slice(0, 160));
            } else if (_fetchFailStreak) {
                logToFile('[抓取异常] 恢复正常（之前连续 ' + _fetchFailStreak + ' 次异常）');
                _fetchFailStreak = 0;
            }

            let data = { images: [], allImages: [], magnets: [], ed2ks: [], torrents: [], txts: [], archives: [], locked: null };
            if (firstPost) {
                const imgElements = firstPost.querySelectorAll('.t_f img, .pcb img');
                // 全量留一份：先只渲染前 N 张，「继续加载」按钮按需追加剩下的
                const _allImgs = Array.from(imgElements)
                    .map(img => img.getAttribute('file') || img.getAttribute('zoomfile') || img.src)
                    .filter(src => src && !src.includes('smilie') && !src.includes('avatar') && !src.includes('torrent.gif'));
                data.allImages = _allImgs;
                data.images = _allImgs.slice(0, STATE.imageCount);

                const magnetRegex = /magnet:\?xt=urn:btih:[0-9a-zA-Z]{32,40}/gi;
                data.magnets = [...new Set(firstPost.innerHTML.match(magnetRegex) || [])];

                const ed2kRegex = /ed2k:\/\/\|file\|[^|]+\|\d+\|[a-fA-F0-9]{32}\|/gi;
                data.ed2ks = [...new Set(firstPost.innerHTML.match(ed2kRegex) || [])];

                const seenUrls = new Set();
                const toAbs = (raw) => { try { return new URL(raw, url).href; } catch(e) { return raw; } };

                // 检测直接链接：.txt / .zip / .rar / .7z
                firstPost.querySelectorAll('a[href$=".txt"], a[href$=".TXT"], a[href$=".zip"], a[href$=".ZIP"], a[href$=".rar"], a[href$=".RAR"], a[href$=".7z"], a[href$=".7Z"]').forEach(a => {
                    const href = toAbs(a.getAttribute('href'));
                    if (seenUrls.has(href)) return;
                    const lc = href.toLowerCase();
                    if (lc.endsWith('.txt')) {
                        seenUrls.add(href);
                        data.txts.push({ name: a.innerText.trim() || href.split('/').pop(), href: href });
                    } else if (/\.(zip|rar|7z)$/i.test(href)) {
                        seenUrls.add(href);
                        const ext = href.match(/\.(zip|rar|7z)$/i)[1].toLowerCase();
                        data.archives.push({ name: a.innerText.trim() || href.split('/').pop(), href: href, type: ext });
                    }
                });

                // 检测论坛附件链接
                const attachElements = firstPost.querySelectorAll('a[href*="mod=attachment"]');
                attachElements.forEach(a => {
                    const href = toAbs(a.getAttribute('href'));
                    const linkText = a.innerText.trim();
                    const siblingText = a.nextElementSibling ? a.nextElementSibling.innerText : '';
                    const fullText = linkText + ' ' + siblingText;

                    if (fullText.includes('.torrent')) {
                        data.torrents.push({ name: linkText || '下载种子', href: href });
                    }
                    if (fullText.includes('.txt') && !seenUrls.has(href)) {
                        seenUrls.add(href);
                        data.txts.push({ name: linkText || '文本文件', href: href });
                    }
                    const archiveMatch = fullText.match(/\.(zip|rar|7z)/i);
                    if (archiveMatch && !seenUrls.has(href)) {
                        seenUrls.add(href);
                        data.archives.push({ name: linkText || '压缩包', href: href, type: archiveMatch[1].toLowerCase() });
                    }
                });

                // 检测隐藏内容（需回复可见 / 需购买主题）
                const lockedDiv = firstPost.querySelector('.locked');
                if (lockedDiv) {
                    const replyLink = lockedDiv.querySelector('a[href*="action=reply"]');
                    const payLink = lockedDiv.querySelector('a[href*="action=pay"]');
                    const recLink = lockedDiv.querySelector('a[href*="action=viewpayments"]');
                    const priceEl = lockedDiv.querySelector('strong');
                    const buyersEl = lockedDiv.querySelector('em.right') || lockedDiv.querySelector('em');
                    // 纯文字提示：去掉里面的链接/按钮（“回复”“购买主题”这些字样），
                    // 操作已经由下面的提示条与按钮承担
                    const _msgClone = lockedDiv.cloneNode(true);
                    _msgClone.querySelectorAll('a, button, em.right').forEach(n => n.remove());
                    const _msgText = (_msgClone.innerText || _msgClone.textContent || '').replace(/\s+/g, ' ').trim();
                    data.locked = {
                        message: _msgText || lockedDiv.innerText.trim(),
                        replyUrl: replyLink ? toAbs(replyLink.getAttribute('href')) : null,
                        // 购买主题类锁定：价格、已购人数、两个操作链接
                        isPay: !!payLink,
                        payUrl: payLink ? toAbs(payLink.getAttribute('href')) : null,
                        recordUrl: recLink ? toAbs(recLink.getAttribute('href')) : null,
                        price: priceEl ? priceEl.innerText.replace(/\s+/g, ' ').trim() : '',
                        buyers: buyersEl ? buyersEl.innerText.replace(/\s+/g, ' ').trim() : '',
                        fullText: (lockedDiv.innerText || '').replace(/\s+/g, ' ').trim()
                    };
                }
            }
            STATE.threadCache[url] = data;
            return data;
        } catch (error) {
            console.error('抓取失败:', error);
            return null;
        }
    };
    // 卡顿归因用：把「抓取帖子 + 解析整页 HTML」整段记成一个执行段
    const fetchThreadData = async (url) => {
        const _sp = _spanStart('fetchThreadData(抓取并解析帖子页)');
        try { return await _fetchThreadDataRaw(url); } finally { _spanEnd(_sp); }
    };

    // ================= 文件提取辅助函数 =================
    // 内联 ZIP 读取器 —— 从中央目录读取元数据，使用浏览器 DecompressionStream 解压
    const extractZipInline = async (buffer) => {
        progress('解压压缩包附件（内联读取器）');
        const bytes = new Uint8Array(buffer);
        const td = new TextDecoder();
        const txtFiles = [];

        // 第一步：倒序查找 EOCD (PK\x05\x06)，定位中央目录
        let eocdOff = -1;
        for (let i = bytes.length - 22; i >= 0; i--) {
            if (bytes[i] === 0x50 && bytes[i+1] === 0x4B && bytes[i+2] === 0x05 && bytes[i+3] === 0x06) {
                eocdOff = i; break;
            }
        }
        if (eocdOff < 0) return txtFiles;

        const eocd = new DataView(bytes.buffer, bytes.byteOffset + eocdOff, 22);
        const cdOff = eocd.getUint32(16, true);  // 中央目录偏移
        const cdSize = eocd.getUint32(12, true);  // 中央目录大小
        if (cdOff + cdSize > bytes.length) return txtFiles;

        // 第二步：遍历中央目录条目，收集 .txt 文件的准确元数据
        const entries = [];
        let pos = cdOff;
        const cdEnd = cdOff + cdSize;
        while (pos < cdEnd - 46) {
            if (bytes[pos] !== 0x50 || bytes[pos+1] !== 0x4B || bytes[pos+2] !== 0x01 || bytes[pos+3] !== 0x02) break;
            const v = new DataView(bytes.buffer, bytes.byteOffset + pos, 46);
            const method      = v.getUint16(10, true);
            const compSize    = v.getUint32(20, true);   // ← 中央目录的 compSize 永远准确
            const nameLen     = v.getUint16(28, true);
            const extraLen    = v.getUint16(30, true);
            const commentLen  = v.getUint16(32, true);
            const localOff    = v.getUint32(42, true);   // local header 偏移
            const fileName    = td.decode(bytes.slice(pos + 46, pos + 46 + nameLen));

            if (!fileName.endsWith('/') && fileName.toLowerCase().endsWith('.txt')) {
                entries.push({ fileName, method, compSize, localOff });
            }
            pos += 46 + nameLen + extraLen + commentLen;
        }

        // 第三步：根据中央目录的 localOff 定位数据，用准确 compSize 解压
        for (const e of entries) {
            if (e.localOff + 30 > bytes.length) continue;
            const lh = new DataView(bytes.buffer, bytes.byteOffset + e.localOff, 30);
            const lhNameLen  = lh.getUint16(26, true);
            const lhExtraLen = lh.getUint16(28, true);
            const dataStart  = e.localOff + 30 + lhNameLen + lhExtraLen;
            const dataEnd    = dataStart + e.compSize;
            if (dataEnd > bytes.length) continue;

            const rawData = bytes.slice(dataStart, dataEnd);
            let content;

            if (e.compSize === 0) {
                content = '';
            } else if (e.method === 0) {
                content = td.decode(rawData);
            } else if (e.method === 8) {
                try {
                    const ds = new DecompressionStream('deflate-raw');
                    const writer = ds.writable.getWriter();
                    const reader = ds.readable.getReader();
                    writer.write(rawData);
                    writer.close();
                    const chunks = [];
                    while (true) {
                        const { done, value } = await reader.read();
                        if (done) break;
                        chunks.push(value);
                    }
                    const totalLen = chunks.reduce((s, c) => s + c.length, 0);
                    const out = new Uint8Array(totalLen);
                    let off = 0;
                    for (const c of chunks) { out.set(c, off); off += c.length; }
                    content = td.decode(out);
                } catch (err) {
                    content = `[解压失败: ${err.message}]`;
                }
            } else {
                content = `[不支持的压缩方法: ${e.method}]`;
            }

            txtFiles.push({ filename: e.fileName, content });
        }

        return txtFiles;
    };

    // JSZip 动态加载（仅作后备，正常情况下内联读取器已足够）
    const loadJSZip = async () => {
        progress('加载 JSZip');
        if (window.JSZip) return window.JSZip;
        await new Promise((resolve, reject) => {
            const s = document.createElement('script');
            s.src = 'https://lib.baomitu.com/jszip/3.10.1/jszip.min.js';
            const t = setTimeout(() => { s.remove(); reject(new Error('CDN 超时')); }, 6000);
            s.onload = () => { clearTimeout(t); window.JSZip ? resolve() : reject(new Error('未挂载')); };
            s.onerror = () => { clearTimeout(t); s.remove(); reject(new Error('网络错误')); };
            document.head.appendChild(s);
        });
        return window.JSZip;
    };

    // ================= 全局请求闸门 =================
    // 一个合集帖首帖可能有几十个附件（种子/TXT/压缩包），每个附件又会多通道重试：
    // 不设限就会一口气打出几百个请求 —— 控制台刷满 CORS/ERR_FAILED、主线程被日志拖住、
    // 页面卡 30 秒（实测 434ms / 2318ms 两个长任务都在这里）。
    const netLog = (...a) => { try { if (STATE.netDebug) console.log(...a); } catch (e) {} };
    const NET_MAX_CONCURRENT = 4;
    let _netActive = 0;
    const _netWaiters = [];
    const netAcquire = () => new Promise(resolve => {
        if (_netActive < NET_MAX_CONCURRENT) { _netActive++; resolve(); return; }
        _netWaiters.push(resolve);
    });
    const netRelease = () => {
        const next = _netWaiters.shift();
        if (next) { next(); return; }   // 名额直接转交给排队者，并发数保持不变
        _netActive = Math.max(0, _netActive - 1);
    };
    // 记住「哪条通道能通」：附件请求第一次成功后，后续直接用它，不再从失败通道挨个试
    const _netChannel = { txt: null, bin: null };

    // GM_xmlhttpRequest 封装 —— 绕过 CORS 限制 + 防盗链（Tampermonkey 下唯一稳的通道）
    const gmFetch = async (url, responseType = 'text') => {
        if (typeof GM_xmlhttpRequest !== 'function') throw new Error('GM_xmlhttpRequest 不可用');
        await netAcquire();
        try {
            return await new Promise((resolve, reject) => {
                const doRequest = (useCookie) => {
                    netLog('[net] →', url);
                    GM_xmlhttpRequest({
                        method: 'GET',
                        url: url,
                        responseType: responseType,
                        timeout: (responseType === 'blob' || responseType === 'arraybuffer') ? 60000 : 30000,
                        headers: {
                            'Referer': location.href,
                            'User-Agent': navigator.userAgent
                        },
                        ...(useCookie && document.cookie ? { cookie: document.cookie } : {}),
                        onload: (resp) => {
                            netLog('[net] ←', resp.status, url);
                            if (resp.status >= 200 && resp.status < 400) resolve(resp);
                            else reject(new Error(`HTTP ${resp.status}`));
                        },
                        onerror: () => {
                            netLog('[net] ✗', url);
                            // 只在「带 cookie 失败」时补一次不带 cookie 的（最多两跳，不会滚雪球）
                            if (useCookie && document.cookie) { doRequest(false); return; }
                            reject(new Error('网络错误'));
                        },
                        ontimeout: () => reject(new Error('请求超时'))
                    });
                };
                doRequest(true);
            });
        } finally {
            netRelease();
        }
    };

    // 二进制下载（种子 / 压缩包）：同样 GM 优先，只有 GM 不可用时才退回 fetch
    const fetchBinary = async (url) => {
        progress('下载附件 ' + String(url).slice(-40));
        const viaGM = async () => {
            const r = await gmFetch(url, 'arraybuffer');
            return r.response;
        };
        const viaFetch = async () => {
            const resp = await fetch(url);
            if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
            return await resp.arrayBuffer();
        };
        const gmOk = typeof GM_xmlhttpRequest === 'function';
        // 上次成功的通道排前面（fetch 在油猴沙箱里对论坛附件必然 CORS 失败，别每次都先撞一遍）
        const order = (gmOk && _netChannel.bin !== 'fetch')
            ? [['gm', viaGM], ['fetch', viaFetch]]
            : [['fetch', viaFetch], ['gm', viaGM]];
        const errs = [];
        for (const [name, fn] of order) {
            if (name === 'gm' && !gmOk) continue;
            try {
                const buf = await fn();
                _netChannel.bin = name;
                return buf;
            } catch (e) { errs.push(`${name}: ${e.message}`); }
        }
        throw new Error(errs.join(' | '));
    };

    // ================= 115 网盘离线下载 API =================
    // 每个 GM 请求都过一层：① 出进度标签（卡死检测看得出卡在哪个请求上）
    // ② 记慢请求（>1.5s 写日志，含调用本身耗时和响应大小）
    // ③ 统一加 20 秒超时，避免请求永远挂着
    // 「调用本身耗时」和「回调耗时」分开记：如果某次 GM_xmlhttpRequest 的**调用**卡住几十秒，
    // 那就是扩展层同步阻塞，和 115 服务器无关
    const gmXhrTracked = (opts) => {
        const t0 = performance.now();
        const label = String(opts.method || 'GET').toUpperCase() + ' ' +
            String(opts.url || '').replace(/^https?:\/\//, '').split('?')[0].slice(0, 48);
        progress('115: 请求 ' + label);
        const _wrap = (fn, kind) => (r) => {
            const ms = performance.now() - t0;
            if (ms > 1500) {
                logToFile('[115 请求] ' + label + ' ' + kind + ' 耗时 ' + Math.round(ms) + 'ms' +
                    (r && r.responseText ? '，响应 ' + Math.round(r.responseText.length / 1024) + 'KB' : ''));
            }
            progress('115: 请求完成 ' + label + ' ' + Math.round(ms) + 'ms');
            if (typeof fn === 'function') { try { fn(r); } catch (e) { logToFile('[115 请求] ' + label + ' 回调异常: ' + (e && e.message)); } }
        };
        const o2 = Object.assign({ timeout: 20000 }, opts);
        o2.onload = _wrap(opts.onload, 'onload');
        o2.onerror = _wrap(opts.onerror, 'onerror');
        o2.ontimeout = _wrap(opts.ontimeout, 'timeout');
        try {
            const ret = GM_xmlhttpRequest(o2);
            const callMs = performance.now() - t0;
            if (callMs > 500) logToFile('[115 请求] ' + label + ' 调用本身耗时 ' + Math.round(callMs) + 'ms（同步阻塞）');
            return ret;
        } catch (e) {
            logToFile('[115 请求] ' + label + ' 调用失败: ' + (e && e.message));
            return undefined;
        }
    };
    const api115 = {
        get: (url) => new Promise((resolve, reject) => {
            gmXhrTracked({
                method: 'GET', url,
                headers: { 'Accept': 'application/json, text/javascript, */*; q=0.01' },
                onload: (r) => { try { resolve(JSON.parse(r.responseText)); } catch(e) { reject(new Error('解析失败')); } },
                onerror: () => reject(new Error('网络错误')),
                ontimeout: () => reject(new Error('超时'))
            });
        }),
        post: (url, data) => new Promise((resolve, reject) => {
            gmXhrTracked({
                method: 'POST', url,
                headers: {
                    'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
                    'Accept': 'application/json, text/javascript, */*; q=0.01',
                    'X-Requested-With': 'XMLHttpRequest'
                },
                data: new URLSearchParams(data).toString(),
                onload: (r) => { try { resolve(JSON.parse(r.responseText)); } catch(e) { reject(new Error('解析失败')); } },
                onerror: () => reject(new Error('网络错误')),
                ontimeout: () => reject(new Error('超时'))
            });
        }),
        postForm: (url, data) => new Promise((resolve, reject) => {
            gmXhrTracked({
                method: 'POST', url,
                data: new URLSearchParams(data).toString(),
                headers: {
                    'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
                    'Accept': 'application/json, text/javascript, */*; q=0.01',
                    'X-Requested-With': 'XMLHttpRequest'
                },
                onload: (r) => { try { resolve(JSON.parse(r.responseText)); } catch(e) { reject(new Error('解析失败')); } },
                onerror: () => reject(new Error('网络错误')),
                ontimeout: () => reject(new Error('超时'))
            });
        }),
        // 直接发送已编码的字符串，不做二次编码
        postRaw: (url, bodyString) => new Promise((resolve, reject) => {
            gmXhrTracked({
                method: 'POST', url,
                data: bodyString,
                headers: {
                    'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
                    'Accept': 'application/json, text/javascript, */*; q=0.01',
                    'X-Requested-With': 'XMLHttpRequest'
                },
                onload: (r) => { try { resolve(JSON.parse(r.responseText)); } catch(e) { reject(new Error('解析失败')); } },
                onerror: () => reject(new Error('网络错误')),
                ontimeout: () => reject(new Error('超时'))
            });
        })
    };

    const offline115GetSign = async () => {
        const resp = await api115.get('https://115.com/?ct=offline&ac=space');
        if (!resp.sign || !resp.time) throw new Error('获取签名失败，请确认已登录 115');
        return { sign: resp.sign, time: resp.time, uid: resp.uid };
    };

    const offline115AddTask = async (url, cid) => {
        progress('115: 提交离线任务（取签名）');
        const auth = await offline115GetSign();
        progress('115: 提交离线任务 POST ' + String(url).slice(-36));
        // 手动拼接 body，url 只编码一次
        let body = `uid=${encodeURIComponent(auth.uid)}&sign=${encodeURIComponent(auth.sign)}&time=${encodeURIComponent(auth.time)}&url=${encodeURIComponent(url)}`;
        if (cid && cid !== '0') body += `&wp_path_id=${encodeURIComponent(cid)}`;
        return await api115.postRaw('https://115.com/web/lixian/?ct=lixian&ac=add_task_url', body);
    };

    const offline115CreateFolder = async (pid, name) => {
        return await api115.postForm('https://webapi.115.com/files/add', { pid, cname: name });
    };

    const offline115FindFolder = async (pid, name) => {
        const folders = await offline115ListFolders(pid);
        const found = folders.find(f => (f.n || f.name) === name);
        return found ? found.cid : null;
    };

    const offline115ListFolders = async (cid = '0') => {
        const resp = await api115.get(`https://webapi.115.com/files?aid=1&cid=${cid}&o=user_ptime&asc=0&offset=0&show_dir=1&limit=1150&format=json`);
        if (!resp.state) throw new Error(resp.error || '获取文件夹列表失败');
        return (resp.data || []).filter(item => item.cid && item.n); // 只返回文件夹
    };

    const offline115GetQuota = async () => {
        try {
            const resp = await api115.get('https://115.com/web/lixian/?ct=lixian&ac=get_quota_package_info');
            if (resp && typeof resp.count === 'number' && typeof resp.surplus === 'number') {
                return {
                    total: resp.count,
                    used: resp.count - resp.surplus,
                    remain: resp.surplus,
                    maxSize: resp.max_size || 0
                };
            }
            return null;
        } catch (e) {
            console.warn('[115] 获取配额失败:', e.message);
            return null;
        }
    };

    // ================= 115 在线解压 + 文件管理 API =================
    const isArchiveUrl = (url) => /\.(zip|rar|7z)$/i.test(url.split('?')[0]);

    const offline115GetExtractInfo = async (pickCode) => {
        return await api115.get(`https://webapi.115.com/files/extract_info?pick_code=${pickCode}&file_name=&page_count=999&paths=%E6%96%87%E4%BB%B6`);
    };

    const offline115ExtractFile = async (pickCode, cid, extractFile, extractDir, paths, password) => {
        const data = {
            pick_code: pickCode,
            extract_file: extractFile,
            extract_dir: extractDir,
            to_pid: cid,
            paths: paths
        };
        if (password) data.password = password;
        return await api115.post('https://webapi.115.com/files/add_extract_file', data);
    };

    // 删除文件（fid 格式：{文件ID: 0}）
    const offline115DeleteFiles = async (fidMap) => {
        return await api115.post('https://webapi.115.com/rb/delete', { fid: fidMap });
    };

    // 批量重命名（115 实际参数格式：files_new_name[<fid>]=<新文件名>）
    const offline115BatchRename = async (fileList) => {
        const params = new URLSearchParams();
        fileList.forEach(f => {
            params.append(`files_new_name[${f.fid}]`, f.file_name);
        });
        return await api115.postRaw('https://webapi.115.com/files/batch_rename', params.toString());
    };

    // ================= 按帖子标题重命名（推送即改名） =================
    // 套用设置中的重命名规则：全部规则按顺序执行，替换留空＝删除该文字
    const offline115ApplyRenameRules = (name) => {
        let rules = STATE.offline115RenameRules;
        if (!Array.isArray(rules)) { STATE.offline115RenameRules = []; rules = []; }
        let out = name || '';
        for (const r of rules) {
            const findStr = r && r.find ? r.find : '';
            if (!findStr) continue;
            const replaceStr = r.replace == null ? '' : String(r.replace);
            const escaped = findStr.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            out = out.replace(new RegExp(escaped, 'g'), replaceStr);
        }
        return out;
    };

    // 115 文件名清洗：非法字符、换行、连续空格、首尾空白与点
    const offline115SanitizeName = (name) => {
        let n = String(name || '')
            .replace(/[\\/:*?"<>|\r\n\t]/g, '_')
            .replace(/\s+/g, ' ')
            .trim();
        n = n.replace(/_{2,}/g, '_');
        n = n.replace(/^[.\s]+/, '').replace(/[.\s_]+$/, '');
        return n;
    };

    // 按字节安全截断（115 名称上限 255 字节，留余量）
    const offline115TruncateByBytes = (str, maxBytes = 200) => {
        let out = '', bytes = 0;
        for (const ch of String(str || '')) {
            const b = typeof TextEncoder !== 'undefined' ? new TextEncoder().encode(ch).length : ch.length;
            if (bytes + b > maxBytes) break;
            out += ch; bytes += b;
        }
        return out.trim();
    };

    // 从链接推测 115 侧原始名字（磁力 dn= / ed2k 文件名 / URL 末段）
    const offline115GuessOrigName = (link) => {
        try {
            if (/^magnet:/i.test(link)) {
                const m = link.match(/[?&]dn=([^&]+)/i);
                return m ? decodeURIComponent(m[1].replace(/\+/g, ' ')) : '';
            }
            if (/^ed2k:\/\//i.test(link)) {
                const parts = link.split('|');
                return parts[2] ? decodeURIComponent(parts[2]) : '';
            }
            const p = new URL(link).pathname;
            let n = p.split('/').pop() || '';
            try { n = decodeURIComponent(n); } catch (e) { /* 保留原样 */ }
            return n;
        } catch (e) { return ''; }
    };

    // 生成目标名：标题 → 套规则 → 清洗 → 多链接拼接 → 限长
    const offline115BuildTitleName = (title, origName, index, total) => {
        let base = offline115SanitizeName(offline115ApplyRenameRules(title || ''));
        if (!base) return '';
        // 保护：删除规则可能把标题削得只剩一两个字（实测出现过改成 "S"、改成空名的情况）。
        // 标题本身够长、结果却短得离谱，就当作规则配错了，宁可不动
        const _rawLen = String(title || '').replace(/\s+/g, '').length;
        if (_rawLen >= 6 && base.replace(/\s+/g, '').length < 3) return '';
        const orig = offline115SanitizeName(origName || '');
        if (total > 1) {
            base = orig ? `${base} - ${orig}` : `${base} (${index + 1})`;
        } else if (orig) {
            const extMatch = orig.match(/(\.[A-Za-z0-9]{1,8})$/);
            if (extMatch && !/^\.\d+$/.test(extMatch[1]) && !base.toLowerCase().endsWith(extMatch[1].toLowerCase())) {
                base += extMatch[1];
            }
        }
        return offline115TruncateByBytes(base, 200);
    };

    const offline115GetInfoHash = (url) => {
        const m = String(url || '').match(/urn:btih:([0-9a-zA-Z]{32,40})/i);
        return m ? m[1].toUpperCase() : '';
    };

    // 列出目录下的全部条目（含分页）
    const offline115ListDirItems = async (cid) => {
        const out = [];
        let offset = 0;
        let pages = 0;
        const limit = 1150;
        while (true) {
            pages++;
            progress('115: 列目标目录（第 ' + pages + ' 页，已有 ' + out.length + ' 项）');
            if (pages > 30) {
                // 3 万项还没列完：目录太大了，继续列只会让改名流程又慢又耗内存
                logToFile('[115] 目标目录条目超过 ' + out.length + '，停止继续列目录');
                break;
            }
            const resp = await api115.get(`https://webapi.115.com/files?aid=1&cid=${cid || '0'}&o=user_ptime&asc=0&offset=${offset}&show_dir=1&limit=${limit}&format=json`);
            if (!resp || !resp.state || !Array.isArray(resp.data) || resp.data.length === 0) break;
            out.push(...resp.data);
            offset += resp.data.length;
            if (resp.data.length < limit) break;
        }
        return out;
    };

    // 推送前给目标目录拍快照（fid 集合）。拿不到快照必须放弃改名——宁可不动，也不能改错
    const offline115SnapshotDir = async (cid, logFn) => {
        try {
            const items = await offline115ListDirItems(cid);
            return new Set(items.map(f => String(f.fid || f.cid || '')).filter(Boolean));
        } catch (e) {
            if (logFn) logFn(`  ⚠️ 读取目标目录失败，本次不改名（避免误改）: ${e.message}`);
            return null;
        }
    };

    // 比对用名字键：去扩展名、去空白、转小写
    // 115 侧会把 / \ : * ? " < > | 这些字符吞掉或换成 _，
    // 例如 ed2k 里的 「【破解/ED2K/xxx】.mp4」在目录里可能变成 「【破解_ED2K_xxx】.mp4」，
    // 两边不归一化就永远匹配不上 → 改名被整批跳过（表现就是"文件名还是原来那段短名字"）
    const offline115NameKey = (s) => String(s || '')
        .replace(/\.[A-Za-z0-9]{1,8}$/, '')
        .replace(/[\\/:*?"<>|_]/g, '')
        // 全角版本也一并抹掉（115 / 资源站偶尔用全角）
        .replace(/[／＼：＊？＂＜＞｜＿]/g, '')
        .replace(/[\s\u3000]+/g, '')
        .toLowerCase();

    // 推送完成后按目标名改名
    // 定位原则：只改「推送后新出现在目标目录中的条目」。
    // 绝不能用离线任务的 file_id —— 115 里它是该任务所属下载目录的 cid（就是保存目录本身），
    // 用它改名会把上一层文件夹改掉。
    const offline115RenamePushed = async (cid, entries, logFn, beforeFids) => {
        const log = logFn || (() => {});
        const list = (entries || []).filter(e => e && e.link && e.newName);
        if (list.length === 0) return { ok: 0, fail: 0 };
        if (!(beforeFids instanceof Set)) {
            log(`  ⚠️ 缺少推送前目录快照，已跳过改名`);
            return { ok: 0, fail: list.length };
        }

        log(`✏️ 按标题改名（${list.length} 项）...`);
        const resolved = new Map(); // link -> {fid, newName}
        const usedFids = new Set();
        const deadline = Date.now() + 60000;
        let emptyRounds = 0; // 连续多轮没有新条目就早退，别让用户干等
        let _round = 0;

        while (Date.now() < deadline && resolved.size < list.length) {
            _round++;
            let newItems = [];
            try {
                const items = await offline115ListDirItems(cid);
                newItems = items.filter(f => {
                    const fid = String(f.fid || f.cid || '');
                    return fid && !beforeFids.has(fid);
                });
            } catch (e) { /* 忽略，下一轮再试 */ }

            progress('115: 改名第 ' + _round + ' 轮，目录新增 ' + newItems.length + ' 项，待认领 ' + (list.length - resolved.size) + ' 项');
            // 任务名：磁力的真实名称，用来匹配目录里那一项
            const taskNameByHash = new Map();
            try {
                const resp = await api115.get('https://115.com/web/lixian/?ct=lixian&ac=task_lists&page=1');
                ((resp && resp.tasks) || []).forEach(t => {
                    if (t && t.info_hash && t.name) taskNameByHash.set(String(t.info_hash).toUpperCase(), String(t.name));
                });
            } catch (e) { /* 忽略 */ }

            for (const e of list) {
                if (resolved.has(e.link)) continue;
                const hash = String(e.hash || offline115GetInfoHash(e.link) || '').toUpperCase();
                const keys = [offline115NameKey(e.origName), offline115NameKey(taskNameByHash.get(hash))]
                    .filter(Boolean);
                if (keys.length === 0) continue;
                const hit = newItems.find(f => {
                    const fid = String(f.fid || f.cid || '');
                    if (!fid || usedFids.has(fid)) return false;
                    const k = offline115NameKey(f.n || f.name || '');
                    return k && keys.includes(k);
                });
                if (hit) {
                    const fid = String(hit.fid || hit.cid);
                    usedFids.add(fid);
                    resolved.set(e.link, { fid, newName: e.newName });
                }
            }

            // 名字对不上时的兜底：新增条目数 >= 待认领数，就按「名字前缀相似度」贪心配对。
            // 115 会把 / 换成 _、也可能按资源自身结构改成文件夹名，纯名字比较经常全灭
            const freeNew = newItems.filter(f => {
                const fid = String(f.fid || f.cid || '');
                return fid && !usedFids.has(fid);
            });
            const unresolved = list.filter(e => !resolved.has(e.link));
            if (unresolved.length > 0 && freeNew.length >= unresolved.length) {
                const onlyOne = (unresolved.length === 1 && freeNew.length === 1);
                const cands = [];
                unresolved.forEach(e => {
                    const k = offline115NameKey(e.origName) || offline115NameKey(e.newName);
                    freeNew.forEach(f => {
                        const n = offline115NameKey(f.n || f.name || '');
                        let score = 0;
                        const len = Math.min(k.length, n.length);
                        while (score < len && k[score] === n[score]) score++;
                        cands.push({ e, f, score });
                    });
                });
                progress('115: 按相似度比对 ' + cands.length + ' 组');
                cands.sort((a, b) => b.score - a.score);
                let claimed = 0;
                for (const c of cands) {
                    if (resolved.has(c.e.link)) continue;
                    // 多对多时只认「开头有共同部分」的，完全不相似的不硬配，免得改错文件
                    if (!onlyOne && c.score <= 0) continue;
                    const fid = String(c.f.fid || c.f.cid);
                    if (!fid || usedFids.has(fid)) continue;
                    usedFids.add(fid);
                    resolved.set(c.e.link, { fid, newName: c.e.newName });
                    claimed++;
                }
                if (claimed > 0) {
                    log(`  ℹ️ 名字没完全对上，按相似度兜底认领 ${claimed} 项`);
                    newItems.forEach(f => log(`     目录新增: ${f.n || f.name || '?'}`));
                }
            }

            if (resolved.size >= list.length) break;
            if (newItems.length === 0) {
                emptyRounds++;
                if (emptyRounds >= 7) break; // 约 21 秒仍无新增，判定不会出现
            } else {
                emptyRounds = 0;
            }
            // 轮询间隔递增（3s → 4.5s → 6s → … 最多 8s）：大目录每次列目录要几百毫秒，
            // 每 3 秒全量扫一遍会让页面一直发黏（实测改名等了 11 秒 = 扫了 3-4 遍）
            await new Promise(r => setTimeout(r, Math.min(3000 + emptyRounds * 1500, 8000)));
        }

        const items = [];
        const seenFid = new Set();
        for (const b of resolved.values()) {
            if (seenFid.has(b.fid)) continue; // 同一项被多条链接命中时只改一次
            seenFid.add(b.fid);
            items.push(b);
        }
        if (items.length === 0) {
            log(`  ⚠️ 目标目录里没有出现新条目，已跳过改名（可能命中已有文件或仍在解析）`);
            return { ok: 0, fail: list.length };
        }

        progress('115: 批量改名 ' + items.length + ' 项');
        let ok = 0, fail = 0;
        for (let i = 0; i < items.length; i += 50) {
            const batch = items.slice(i, i + 50);
            let done = false;
            try {
                const r = await offline115BatchRename(batch.map(b => ({ fid: b.fid, file_name: b.newName })));
                if (r && (r.state === true || r.state === 'true')) {
                    batch.forEach(b => log(`  ✅ 改名 → ${b.newName}`));
                    ok += batch.length; done = true;
                } else {
                    log(`  ⚠️ 批量改名失败：${(r && (r.error || r.message)) || '未知错误'}，逐条重试`);
                }
            } catch (e) {
                log(`  ⚠️ 批量改名异常：${e.message}，逐条重试`);
            }
            if (!done) {
                for (const b of batch) {
                    try {
                        const r = await offline115BatchRename([{ fid: b.fid, file_name: b.newName }]);
                        if (r && (r.state === true || r.state === 'true')) { ok++; log(`  ✅ 改名 → ${b.newName}`); }
                        else { fail++; log(`  ❌ 改名失败 → ${b.newName}`); }
                    } catch (e) { fail++; log(`  ❌ 改名异常 → ${b.newName}`); }
                    await new Promise(r2 => setTimeout(r2, 800));
                }
            }
        }
        const unresolvedEntries = list.filter(e => !resolved.has(e.link));
        if (unresolvedEntries.length > 0) {
            fail += unresolvedEntries.length;
            log(`  ⚠️ ${unresolvedEntries.length} 项未能在目标目录中定位，已加入重试队列（文件下完后点「🔄 重试改名」）`);
        }
        log(`✏️ 改名完成：${ok} 成功，${fail} 失败`);
        return { ok, fail, unresolved: unresolvedEntries };
    };

    // 改名没认领到的条目先攒着：115 离线还没落盘时（60 秒内目录里没出现新条目）改名会被跳过，
    // 留个「🔄 重试改名」按钮，等文件下完再改，不用重新推送
    const _pendingRenames = [];
    const offline115RefreshRetryBtn = () => {
        const b = document.getElementById('offline115-retry-rename');
        if (!b) return;
        const n = _pendingRenames.reduce((s, p) => s + p.entries.length, 0);
        b.style.display = n > 0 ? '' : 'none';
        b.innerText = `🔄 重试改名 (${n})`;
    };

    // 推送全部成功 → 按钮永久锁成绿色「✅ 5/5」，不再恢复成可点状态
    // 之前是 3 秒后恢复原文案，手一滑就会把同一批链接再推一遍（115 里会变成重复任务）
    const lock115PushBtn = (btn, ok, total) => {
        if (!btn) return;
        btn.dataset.customPushed = '1';
        btn.innerText = `✅ ${ok}/${total}`;
        btn.disabled = true;
        btn.style.background = '#28a745';
        btn.style.color = '#fff';
        btn.style.cursor = 'default';
        btn.style.opacity = '1';
        btn.title = '已推送成功，按钮已锁定（刷新页面可恢复）';
    };

    // 推送核心（列表页/详情页共用）：opts.title 存在时，推完按标题改名
    const offline115PushLinks = async (links, btn, opts = {}) => {
        progress('115: 推送 ' + links.length + ' 条链接');
        const folderNameOverride = opts.folderNameOverride;
        const title = opts.title || '';
        const logTag = opts.logTag || '从帖子推送';
        const cid = (document.getElementById('offline115-cid')?.value || '0').trim() || '0';
        const newFolder = folderNameOverride !== undefined
            ? folderNameOverride
            : ((document.getElementById('offline115-newfolder')?.value || '').trim());
        const logEl = document.getElementById('offline115-log');
        if (btn) { btn.disabled = true; }
        const origText = btn ? btn.innerText : '';
        if (btn) btn.innerText = '推送中...';

        const log = (msg) => logToPanel(logEl, msg);

        log(`\n--- ${logTag} (${links.length} 条) ---`);

        let targetCid = cid;
        if (newFolder) {
            log(`📁 创建文件夹「${newFolder}」...`);
            try {
                const createResp = await offline115CreateFolder(targetCid, newFolder);
                if (createResp.state && createResp.cid) {
                    targetCid = createResp.cid;
                    log(`✅ 文件夹创建成功 (CID: ${targetCid})`);
                } else if (createResp.errno === 20004 || (createResp.error && createResp.error.includes('已存在'))) {
                    log(`ℹ️ 文件夹已存在，查找中...`);
                    const existingCid = await offline115FindFolder(targetCid, newFolder);
                    if (existingCid) { targetCid = existingCid; log(`✅ 找到已有文件夹 (CID: ${targetCid})`); }
                }
            } catch (e) { log(`⚠️ 文件夹处理失败: ${e.message}`); }
        }

        // 改名用：推送前先记录目标目录已有的 fid，之后只认新增条目
        const beforeFids = title ? await offline115SnapshotDir(targetCid, log) : null;

        let ok = 0, fail = 0;
        const pushed = [];
        for (let i = 0; i < links.length; i++) {
            const link = links[i];
            const short = link.length > 60 ? link.substring(0, 60) + '...' : link;
            try {
                const resp = await offline115AddTask(link, targetCid);
                if (resp.state === true || resp.state === 'true' || resp.error_code === 10008) {
                    ok++; log(`  [${i + 1}/${links.length}] ✅ ${short}`);
                    pushed.push({ link, index: i, hash: (resp && resp.info_hash) || '' });
                } else {
                    fail++; log(`  [${i + 1}/${links.length}] ❌ ${resp.error_msg || '失败'}`);
                }
            } catch (e) { fail++; log(`  [${i + 1}/${links.length}] ❌ ${e.message}`); }
        }
        log(`🎉 推送完成：${ok} 成功，${fail} 失败`);

        const allOk = (fail === 0 && ok > 0);
        const willRename = !!(title && pushed.length > 0);
        if (btn) {
            btn.innerText = `✅ ${ok}/${links.length}`;
            if (allOk) {
                // 全部成功：直接锁死，不再返回可点状态
                lock115PushBtn(btn, ok, links.length);
            } else if (!willRename) {
                // 有失败：3 秒后恢复，允许重试
                setTimeout(() => { btn.innerText = origText; btn.disabled = false; }, 3000);
            }
        }

        // 按帖子标题改名（仅新按钮触发）
        if (willRename) {
            const entries = pushed.map(p => {
                const origName = offline115GuessOrigName(p.link);
                return {
                    link: p.link,
                    hash: p.hash || offline115GetInfoHash(p.link),
                    origName,
                    newName: offline115BuildTitleName(title, origName, p.index, links.length)
                };
            }).filter(e => e.newName);
            if (entries.length === 0) {
                log(`  ⚠️ 标题套用规则后为空，未改名`);
            } else {
                const rr = await offline115RenamePushed(targetCid, entries, log, beforeFids) || { ok: 0, fail: entries.length };
                // 改名结果直接弹出来：以前只写进 115 面板的日志里，用户看不到，
                // 很容易误以为"改成功了但只改了一半"
                if (rr.ok > 0) {
                    showToast(`✅ 已按标题改名 ${rr.ok} 项` + (rr.fail ? `，${rr.fail} 项未改` : ''), 'success');
                } else {
                    showToast(`⚠️ 改名未生效（${rr.fail} 项）：文件还没落盘或名字对不上，详情见 115 面板日志`, 'error');
                }
                if (rr.unresolved && rr.unresolved.length > 0) {
                    _pendingRenames.push({ cid: targetCid, entries: rr.unresolved, beforeFids });
                    offline115RefreshRetryBtn();
                }
            }
            // 全部成功的按钮已锁定，改名结束后不要把它恢复成可点状态
            if (btn && btn.dataset.customPushed !== '1') { btn.innerText = origText; btn.disabled = false; }
        }

        const quotaEl = document.getElementById('offline115-quota');
        if (quotaEl) {
            const quota = await offline115GetQuota();
            if (quota) {
                quotaEl.innerText = `📊 配额：剩 ${quota.remain} / 总 ${quota.total} 个${quota.maxSize ? ' (容量 ' + quota.maxSize + 'GB)' : ''}`;
                quotaEl.style.color = quota.remain < 100 ? '#dc3545' : quota.remain < 500 ? '#ffc107' : '#888';
            }
        }
        return { ok, fail };
    };

    // 「推送+标题」按钮工厂：沿用原按钮样式，保证大小形状一致
    const offline115MakeTitleBtn = (refBtn, linksOrFn, titleOrFn, label) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.innerText = label || '☁️ 推送+标题';
        b.title = '推送并按帖子标题重命名（套用设置中的重命名规则）';
        b.style.cssText = refBtn.style.cssText;
        b.onclick = (ev) => {
            ev.preventDefault(); ev.stopPropagation();
            const links = typeof linksOrFn === 'function' ? linksOrFn() : linksOrFn;
            const t = (typeof titleOrFn === 'function' ? titleOrFn() : titleOrFn) || '';
            if (!t) { showToast('未找到帖子标题，无法按标题改名', 'error'); return; }
            offline115PushLinks(links, b, { title: t, logTag: '按标题推送' });
        };
        // 纯图标小按钮：插入后锁定为原按钮宽度，保证外形一致
        if ((label || '').length <= 4) {
            requestAnimationFrame(() => {
                const w = refBtn.getBoundingClientRect().width;
                if (w > 0) {
                    b.style.width = Math.round(w) + 'px';
                    b.style.padding = '0';
                    b.style.boxSizing = 'border-box';
                    b.style.textAlign = 'center';
                    b.style.whiteSpace = 'nowrap';
                    b.style.overflow = 'hidden';
                }
            });
        }
        return b;
    };

    // 自动重命名：扫描目录中文件/文件夹，应用重命名规则
    const offline115AutoRename = async (cid, logFn) => {
        let rules = STATE.offline115RenameRules;
        if (!Array.isArray(rules)) { STATE.offline115RenameRules = []; rules = []; }
        if (rules.length === 0) return;

        logFn(`✏️ 开始自动重命名（${rules.length} 条规则，目标目录 CID=${cid}）...`);
        for (const r of rules) logFn(`  规则: "${r.find}" → "${r.replace}"`);

        let offset = 0;
        const renameList = [];
        let totalScanned = 0;

        try {
            while (true) {
                const resp = await api115.get(`https://webapi.115.com/files?aid=1&cid=${cid}&o=user_ptime&asc=0&offset=${offset}&show_dir=1&limit=1150&format=json`);
                if (!resp.state || !resp.data || resp.data.length === 0) break;

                for (const f of resp.data) {
                    const name = f.n || f.name || '';
                    if (!name) continue;
                    totalScanned++;

                    for (const rule of rules) {
                        const findStr = rule.find || '';
                        if (!findStr) continue;
                        const replaceStr = rule.replace || '';

                        const matched = name.includes(findStr);
                        if (!matched) continue;

                        // 转义特殊字符，构造正则
                        const escaped = findStr.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
                        const regex = new RegExp(escaped, 'g');
                        const newName = name.replace(regex, replaceStr);

                        logFn(`  🔍 "${name}" 匹配 "${findStr}" → "${newName}"`);

                        if (newName !== name && newName.length > 0 && newName.length <= 255) {
                            renameList.push({ fid: f.fid, file_name: newName });
                            break; // 一个文件只匹配第一个规则
                        } else {
                            logFn(`    ⚠️ 替换后名称为空或超长，跳过`);
                        }
                    }
                }
                offset += resp.data.length;
            }

            if (renameList.length > 0) {
                logFn(`  共 ${renameList.length} 个文件需重命名，开始执行...`);
                for (let i = 0; i < renameList.length; i += 50) {
                    const batch = renameList.slice(i, i + 50);
                    const result = await offline115BatchRename(batch);
                    logFn(`  ${result.state ? '✅' : '❌'} 批次 ${Math.min(i + 50, renameList.length)}/${renameList.length}: ${result.state ? '成功' : (result.error || result.message || '未知错误')}`);
                }
                logFn(`✏️ 重命名完成：${renameList.length} 个文件已更名（共扫描 ${totalScanned} 个）`);
            } else {
                logFn(`✏️ 未找到匹配文件（共扫描 ${totalScanned} 个）`);
            }
        } catch (e) {
            logFn(`✏️ 重命名出错: ${e.message}`);
        }
    };

    // 轮询解压进度
    const offline115GetUnzipProgress = async (extractId) => {
        return await api115.get(`https://webapi.115.com/files/add_extract_file?extract_id=${extractId}`);
    };

    // 从目录中查找指定文件名的 pick_code
    const offline115FindFilePickCode = async (cid, fileName) => {
        try {
            const resp = await api115.get(`https://webapi.115.com/files?aid=1&cid=${cid}&o=user_ptime&asc=0&offset=0&show_dir=0&limit=100&format=json`);
            if (!resp.state || !resp.data) return null;
            // 查找最近添加的匹配文件
            const target = resp.data.find(f => f.n && f.n === fileName);
            return target ? target.pc : null; // pc = pick_code
        } catch (e) {
            console.warn('[115] 查找文件失败:', e.message);
            return null;
        }
    };

    // 等待离线任务完成并解压（支持密码、自动删除、重命名）
    const offline115WaitAndExtract = async (url, cid, logFn, password) => {
        // 提取文件名
        let fileName = '';
        try {
            const urlPath = new URL(url).pathname;
            fileName = decodeURIComponent(urlPath.split('/').pop());
        } catch(e) {}

        // 轮询任务完成
        logFn(`  ⏳ 等待下载完成...`);
        const maxWait = 180;
        let completed = false;
        for (let i = 0; i < maxWait; i++) {
            await new Promise(r => setTimeout(r, 5000));
            try {
                const taskResp = await api115.get('https://115.com/web/lixian/?ct=lixian&ac=task_lists&page=1');
                if (taskResp.state && taskResp.tasks) {
                    const task = taskResp.tasks.find(t => {
                        if (t.url && t.url === url) return true;
                        const hash = url.match(/[a-fA-F0-9]{40}/);
                        if (hash && t.info_hash && t.info_hash.toUpperCase() === hash[0].toUpperCase()) return true;
                        if (t.name && fileName && t.name === fileName) return true;
                        return false;
                    });
                    if (task) {
                        if (task.status === -1) {
                            logFn(`  ❌ 离线下载失败: ${task.err_msg || '未知错误'}`);
                            return;
                        }
                        if (task.percentDone >= 99.9) { completed = true; break; }
                        logFn(`  ⏳ 下载中 ${task.percentDone.toFixed(1)}%...`);
                    }
                }
            } catch (e) { /* 忽略 */ }
        }

        if (!completed) { logFn(`  ⚠️ 等待超时，跳过`); return; }
        logFn(`  ✅ 下载完成，开始解压...`);

        await new Promise(r => setTimeout(r, 3000));

        // 查找文件
        let pickCode = await offline115FindFilePickCode(cid, fileName);
        let fileFid = null;
        let fileN = '';

        if (!pickCode && fileName) {
            try {
                const resp = await api115.get(`https://webapi.115.com/files?aid=1&cid=${cid}&o=user_ptime&asc=0&offset=0&show_dir=0&limit=20&format=json`);
                if (resp.state && resp.data) {
                    const archive = resp.data.find(f => f.n && /\.(zip|rar|7z)$/i.test(f.n));
                    if (archive) { pickCode = archive.pc; fileFid = archive.fid; fileN = archive.n; }
                }
            } catch(e) {}
        }

        // 获取 fid（用于删除和重命名）
        if (pickCode && !fileFid) {
            try {
                const resp = await api115.get(`https://webapi.115.com/files?aid=1&cid=${cid}&o=user_ptime&asc=0&offset=0&show_dir=0&limit=100&format=json`);
                if (resp.state && resp.data) {
                    const f = resp.data.find(x => x.pc === pickCode);
                    if (f) { fileFid = f.fid; fileN = f.n; }
                }
            } catch(e) {}
        }

        if (!pickCode) { logFn(`  ⚠️ 未在目录中找到文件`); return; }

        // 获取压缩包信息并解压
        try {
            const info = await offline115GetExtractInfo(pickCode);
            if (!info.state || !info.data || !info.data.list) {
                logFn(`  ⚠️ 获取解压列表失败`);
                return;
            }

            // 检测是否需要密码
            if (info.data.need_password && !password) {
                logFn(`  🔑 此压缩包需要密码，请在面板中输入密码后点击继续`);
                // 在面板中显示密码输入
                showPasswordInput(url, cid, logFn);
                return;
            }

            const extractFiles = [];
            const extractDirs = [];
            let paths = '';
            for (const item of info.data.list) {
                if (item.file_category === 1) extractFiles.push(item.file_name);
                if (item.file_category === 0) extractDirs.push(item.file_name);
            }
            if (info.data.paths) paths = info.data.paths.map(p => p.file_name).join('/');

            const extractResult = await offline115ExtractFile(pickCode, cid, extractFiles, extractDirs, paths, password);

            if (extractResult.state) {
                logFn(`  ✅ 解压成功`);

                // 轮询等待解压完成后删除压缩包
                if (fileFid) {
                    logFn(`  ⏳ 等待解压完成后删除压缩包...`);
                    let deleteReady = false;
                    if (extractResult.data && extractResult.data.extract_id) {
                        for (let i = 0; i < 60; i++) {
                            await new Promise(r => setTimeout(r, 3000));
                            try {
                                const progress = await offline115GetUnzipProgress(extractResult.data.extract_id);
                                if (progress && progress.state && progress.data && progress.data.percent >= 100) {
                                    deleteReady = true; break;
                                }
                                if (progress && progress.state === false) break;
                            } catch(e) { break; }
                        }
                    } else {
                        // 无 extract_id，等固定时间
                        await new Promise(r => setTimeout(r, 10000));
                        deleteReady = true;
                    }

                    if (deleteReady) {
                        try {
                            const delResult = await offline115DeleteFiles({ [fileFid]: 0 });
                            if (delResult.state) {
                                logFn(`  🗑️ 已删除压缩包`);
                            } else if (delResult.error && delResult.error.includes('已删除')) {
                                logFn(`  ℹ️ 压缩包已自动删除`);
                            } else {
                                logFn(`  ⚠️ 删除失败: ${delResult.error || delResult.message || '未知'}`);
                            }
                        } catch(e) {
                            logFn(`  ⚠️ 删除出错: ${e.message}`);
                        }
                    }
                }
            } else {
                const errMsg = extractResult.error || extractResult.message || '未知错误';
                // 密码错误
                if (errMsg.includes('密码') || errMsg.includes('password') || extractResult.errno === 911) {
                    logFn(`  🔑 密码错误或需要密码，请在面板中输入密码后点击继续`);
                    showPasswordInput(url, cid, logFn);
                } else {
                    logFn(`  ❌ 解压失败: ${errMsg}`);
                }
            }
        } catch (e) {
            logFn(`  ⚠️ 解压过程出错: ${e.message}`);
        }
    };

    // 密码输入 UI
    const showPasswordInput = (url, cid, logFn, pickCodeOverride) => {
        const logEl = document.getElementById('offline115-log');
        if (!logEl) return;

        const existingPw = document.getElementById('offline115-pw-wrap');
        if (existingPw) existingPw.remove();

        const pwWrap = document.createElement('div');
        pwWrap.id = 'offline115-pw-wrap';
        pwWrap.style.cssText = 'margin-top:6px; padding:8px; border:1px solid #ffc107; border-radius:4px; background:#fffdf5;';
        pwWrap.innerHTML = `
            <div style="font-size:12px; color:#856404; margin-bottom:4px;">🔑 压缩包需要密码：</div>
            <div style="display:flex; gap:4px;">
                <input type="password" id="offline115-pw-input" style="flex:1; padding:4px 6px; font-size:12px; border:1px solid #ccc; border-radius:3px;" placeholder="输入解压密码">
                <button type="button" id="offline115-pw-submit" style="padding:4px 10px; font-size:12px; cursor:pointer; background:#28a745; color:#fff; border:none; border-radius:3px; font-weight:bold;">继续解压</button>
            </div>
        `;
        logEl.appendChild(pwWrap);
        logEl.scrollTop = logEl.scrollHeight;

        const pwInput = pwWrap.querySelector('#offline115-pw-input');
        const pwBtn = pwWrap.querySelector('#offline115-pw-submit');

        const submitPw = async () => {
            const password = pwInput.value.trim();
            if (!password) { pwInput.focus(); return; }
            pwBtn.disabled = true;
            pwBtn.innerText = '解压中...';
            logFn(`  🔑 使用密码重新解压...`);
            await offline115WaitAndExtract(url, cid, logFn, password);
            pwWrap.remove();
        };

        pwBtn.onclick = submitPw;
        pwInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') submitPw(); });
        pwInput.focus();
    };

    // 批量处理压缩包解压（推送完成后调用，扫描目录中所有压缩包）
    const offline115ExtractArchives = async (urls, cid, logFn) => {
        logFn(`\n📦 开始扫描目标目录中的压缩包...`);

        // 方式1：检查推送的 URL 是否直接是压缩包链接
        const archiveUrls = urls.filter(u => isArchiveUrl(u));

        // 方式2：扫描目标目录，查找最近添加的压缩包
        let foundArchives = [];
        try {
            const resp = await api115.get(`https://webapi.115.com/files?aid=1&cid=${cid}&o=user_ptime&asc=0&offset=0&show_dir=0&limit=50&format=json`);
            if (resp.state && resp.data) {
                foundArchives = resp.data.filter(f => f.n && /\.(zip|rar|7z)$/i.test(f.n));
                logFn(`  扫描到 ${foundArchives.length} 个压缩包（共 ${resp.data.length} 个文件）`);
                for (const a of foundArchives) logFn(`    📦 ${a.n} (fid=${a.fid})`);
            }
        } catch(e) { logFn(`  ⚠️ 扫描目录失败: ${e.message}`); }

        if (archiveUrls.length === 0 && foundArchives.length === 0) {
            logFn(`📦 未发现压缩包，跳过解压`);
            return;
        }

        logFn(`📦 共 ${foundArchives.length} 个压缩包，开始逐个解压...`);

        // 逐个解压
        for (const archive of foundArchives) {
            const archiveBaseName = archive.n.replace(/\.(zip|rar|7z)$/i, '');
            logFn(`\n📦 解压: ${archive.n}`);

            try {
                const info = await offline115GetExtractInfo(archive.pc);
                if (!info.state || !info.data || !info.data.list) {
                    logFn(`  ⚠️ 获取解压列表失败`);
                    continue;
                }

                // 检测密码
                if (info.data.need_password) {
                    logFn(`  🔑 此压缩包需要密码，请在面板中输入密码后点击继续`);
                    showPasswordInput(null, cid, logFn, archive.pc);
                    continue;
                }

                const extractFiles = [];
                const extractDirs = [];
                let paths = '';
                for (const item of info.data.list) {
                    if (item.file_category === 1) extractFiles.push(item.file_name);
                    if (item.file_category === 0) extractDirs.push(item.file_name);
                }
                if (info.data.paths) paths = info.data.paths.map(p => p.file_name).join('/');

                // 判断是否需要创建文件夹：文件数 > 1 或压缩包内有路径信息
                let targetCid = cid;
                const needsFolder = extractFiles.length > 1 || (info.data.paths && info.data.paths.length > 0);
                if (needsFolder) {
                    logFn(`  📁 多文件压缩包，创建文件夹「${archiveBaseName}」...`);
                    try {
                        const folderResp = await offline115CreateFolder(cid, archiveBaseName);
                        if (folderResp.state && folderResp.cid) {
                            targetCid = folderResp.cid;
                            logFn(`  ✅ 文件夹创建成功 (CID: ${targetCid})`);
                        } else if (folderResp.errno === 20004 || (folderResp.error && folderResp.error.includes('已存在'))) {
                            const existingCid = await offline115FindFolder(cid, archiveBaseName);
                            if (existingCid) { targetCid = existingCid; logFn(`  ℹ️ 使用已有文件夹`); }
                        }
                    } catch(e) { logFn(`  ⚠️ 创建文件夹失败，解压到当前目录`); }
                }

                const extractResult = await offline115ExtractFile(archive.pc, targetCid, extractFiles, extractDirs, paths);
                if (extractResult.state) {
                    logFn(`  ✅ 解压成功${needsFolder ? '（到文件夹）' : ''}`);

                    // 等待解压完成
                    const extractId = extractResult.data?.extract_id;
                    if (extractId) {
                        logFn(`  ⏳ 等待解压完成...`);
                        for (let i = 0; i < 60; i++) {
                            await new Promise(r => setTimeout(r, 3000));
                            try {
                                const prog = await offline115GetUnzipProgress(extractId);
                                if (prog?.data?.percent >= 100) break;
                                if (prog?.state === false) { logFn(`  ⚠️ 解压状态异常`); break; }
                            } catch(e) { break; }
                        }
                    } else { await new Promise(r => setTimeout(r, 10000)); }

                    // 删除压缩包
                    if (archive.fid) {
                        try {
                            const delResult = await offline115DeleteFiles({ [archive.fid]: 0 });
                            if (delResult.state) {
                                logFn(`  🗑️ 已删除压缩包`);
                            } else if (delResult.error && delResult.error.includes('已删除')) {
                                logFn(`  ℹ️ 压缩包已自动删除`);
                            } else {
                                logFn(`  ⚠️ 删除失败: ${delResult.error || delResult.message || '未知'}`);
                            }
                        } catch(e) { logFn(`  ⚠️ 删除出错: ${e.message}`); }
                    }
                } else {
                    const errMsg = extractResult.error || extractResult.message || '未知';
                    if (errMsg.includes('密码') || errMsg.includes('password')) {
                        logFn(`  🔑 需要密码`);
                        showPasswordInput(null, cid, logFn, archive.pc);
                    } else {
                        logFn(`  ❌ 解压失败: ${errMsg}`);
                    }
                }
            } catch(e) {
                logFn(`  ❌ 解压出错: ${e.message}`);
            }
        }

        logFn(`📦 解压流程结束`);
    };

    // ================= 种子 → 磁力链接转换 =================
    const torrentToMagnet = async (torrentUrl) => {
        progress('种子转磁力 ' + String(torrentUrl).slice(-40));
        // 第一步：下载种子文件（fetchBinary 内部会选通道 + 走并发闸门）
        let buffer;
        try {
            buffer = await fetchBinary(torrentUrl);
        } catch (e) {
            return { error: '无法下载种子文件' };
        }

        const bytes = new Uint8Array(buffer);
        if (bytes.length < 10 || bytes[0] !== 0x64) {
            return { error: '不是有效的种子文件' };
        }

        // 第二步：bencode 解析，定位 info 字典的原始字节范围
        // ⚠️ 旧实现的循环全是「一直往后找某个字节」的写法，没有任何边界检查：
        //     while (bytes[cp] !== 0x3A) cp++   /   while (bytes[pos] !== 0x65) pos++
        // 种子被截断（下载到一半、超时）、或者附件地址返回的其实是登录页/WAF 验证页/404 页面时，
        // 越界后 bytes[cp] 变成 undefined，永远不等于 0x3A / 0x65 → 死循环，且不抛错。
        // 主线程被它 100% 占住、日志也跟着断，Chrome 直接弹「页面无响应」。
        // 提取时一个帖子最多读 12 个附件，100 个帖子就是上千次，只要有一个坏种子就会永久卡死。
        // 这里改成严格有界的解析：任何越界/格式不对立刻抛错，退化成「这个附件转不了磁力」，不会卡住页面。
        const td = new TextDecoder();
        const total = bytes.length;
        let pos = 0;
        const fail = (why) => { throw new Error(why || 'bencode 格式错误'); };
        let _steps = 0;

        const parseString = () => {
            if (++_steps > 200000) fail('bencode 结构过大');
            let cp = pos;
            while (cp < total && bytes[cp] !== 0x3A) cp++;
            if (cp >= total) fail('缺少字符串长度分隔符');
            const digits = td.decode(bytes.subarray(pos, cp));
            if (cp - pos > 20 || !/^\d+$/.test(digits)) fail('字符串长度非法');
            const len = Number(digits);
            pos = cp + 1;
            if (!Number.isFinite(len) || pos + len > total) fail('字符串越界');
            const s = td.decode(bytes.subarray(pos, pos + len));
            pos += len;
            return s;
        };

        const skip = (depth) => {
            if (++_steps > 200000) fail('bencode 结构过大');
            if (depth > 64) fail('bencode 嵌套过深');
            const c = bytes[pos];
            if (c === undefined) fail('数据提前结束');
            if (c === 0x69) {                       // i<整数>e
                const e = bytes.indexOf(0x65, pos + 1);
                if (e < 0) fail('整数缺少结束符');
                pos = e + 1;
            } else if (c === 0x6C) {                // l...e 列表
                pos++;
                while (pos < total && bytes[pos] !== 0x65) skip(depth + 1);
                if (bytes[pos] !== 0x65) fail('列表缺少结束符');
                pos++;
            } else if (c === 0x64) {                // d...e 字典
                pos++;
                while (pos < total && bytes[pos] !== 0x65) { parseString(); skip(depth + 1); }
                if (bytes[pos] !== 0x65) fail('字典缺少结束符');
                pos++;
            } else {
                parseString();
            }
        };

        let infoStart = -1, infoEnd = -1;
        try {
            if (bytes[pos] !== 0x64) return { error: '不是有效的种子文件（顶层不是字典）' };
            pos++; // 跳过顶层 'd'
            while (pos < total && bytes[pos] !== 0x65) {
                const key = parseString();
                if (key === 'info') {
                    infoStart = pos;
                    skip(0);
                    infoEnd = pos;
                    break;
                } else {
                    skip(0);
                }
            }
        } catch (e) {
            return { error: '种子解析中止：' + (e && e.message) };
        }

        if (infoStart < 0 || infoEnd <= infoStart) return { error: '种子文件中未找到 info 段' };

        // 第三步：SHA-1 哈希 info 原始字节
        const infoBytes = bytes.slice(infoStart, infoEnd);
        const hashBuffer = await crypto.subtle.digest('SHA-1', infoBytes);
        const hashHex = Array.from(new Uint8Array(hashBuffer))
            .map(b => b.toString(16).padStart(2, '0'))
            .join('')
            .toUpperCase();

        return { magnet: `magnet:?xt=urn:btih:${hashHex}` };
    };

    const fetchTxtContent = async (url, referer) => {
        progress('读取文本附件 ' + String(url).slice(-40));
        const ref = referer || location.href;
        // XHR 请求
        const xhrFetch = (u) => new Promise((resolve, reject) => {
            const xhr = new XMLHttpRequest();
            xhr.open('GET', u, true);
            xhr.responseType = 'text';
            xhr.timeout = 45000;
            xhr.withCredentials = true;
            xhr.setRequestHeader('Accept', 'text/plain, */*');
            try { xhr.setRequestHeader('Referer', ref); } catch(e) {}
            xhr.onload = () => {
                if (xhr.status >= 200 && xhr.status < 400) {
                    resolve({ text: xhr.responseText, contentType: xhr.getResponseHeader('Content-Type') || '' });
                } else if (xhr.status === 0) {
                    reject(new Error('XHR status 0 (CORS/网络)'));
                } else {
                    reject(new Error(`XHR HTTP ${xhr.status}`));
                }
            };
            xhr.onerror = () => reject(new Error('XHR onerror'));
            xhr.ontimeout = () => reject(new Error('XHR timeout'));
            xhr.send();
        });

        const fetchDirect = async () => {
            const resp = await fetch(url, { credentials: 'include', cache: 'no-cache' });
            if (!resp.ok) throw new Error(`fetch HTTP ${resp.status}`);
            return { text: await resp.text(), contentType: resp.headers.get('Content-Type') || '' };
        };

        // 通道顺序：GM 优先（能带 Referer、绕 CORS，油猴下唯一稳的），XHR / fetch 只做兜底。
        // 旧顺序是 fetch → XHR → GM，前两条在油猴沙箱里必然 CORS 失败，
        // 每个附件先刷两条报错才走到能用的那条 —— 附件一多就把控制台和主线程拖死。
        const channels = [
            ['gm', async () => {
                const gmResp = await gmFetch(url, 'text');
                return { text: gmResp.responseText, contentType: '' };
            }],
            ['xhr', () => xhrFetch(url)],
            ['fetch', fetchDirect],
        ];
        // 上次成功的通道直接排到最前
        if (_netChannel.txt) {
            channels.sort((a, b) => (b[0] === _netChannel.txt ? 1 : 0) - (a[0] === _netChannel.txt ? 1 : 0));
        }

        const tryOnce = async () => {
            const errs = [];
            for (const [name, fn] of channels) {
                if (name === 'gm' && typeof GM_xmlhttpRequest !== 'function') continue;
                try {
                    const out = await fn();
                    _netChannel.txt = name;
                    return out;
                } catch (e) { errs.push(`${name}: ${e.message}`); }
            }
            const err = new Error(errs.join(' | '));
            // 三条通道全挂且是跨域/网络级失败 → 重试也是白打一遍，标记出来直接放弃
            err.deterministic = /CORS|status 0|Failed to fetch|XHR onerror/i.test(err.message)
                && !/HTTP 5\d\d/.test(err.message);
            throw err;
        };

        // 最多 2 轮（旧的 3 轮 × 3 通道 = 9 个请求/附件，合集帖直接炸）
        let lastErr;
        for (let i = 0; i < 2; i++) {
            try {
                const result = await tryOnce();
                let { text, contentType } = result;

                if (contentType && contentType.includes('text/html')) {
                    const doc = new DOMParser().parseFromString(text, 'text/html');
                    const dlLink = doc.querySelector('a[href*="aid="]') || doc.querySelector('a[download]');
                    if (dlLink && dlLink.href !== url) {
                        return fetchTxtContent(new URL(dlLink.getAttribute('href'), url).href);
                    }
                    const bodyText = doc.body?.innerText?.trim();
                    if (bodyText && bodyText.length < 100000) return bodyText;
                    if (text.includes('登录') || text.includes('login') || doc.querySelector('form[action*="login"]')) {
                        throw new Error('需要登录才能访问附件，请先在论坛登录');
                    }
                    return null;
                }
                return text;
            } catch (e) {
                lastErr = e.message;
                if (e.deterministic) break;            // 确定性失败不重试
                if (i === 0) await new Promise(r => setTimeout(r, 1200));
            }
        }

        netLog('[net] 附件读取失败:', url, lastErr);
        throw new Error(`无法访问: ${url.substring(0, 80)}...`);
    };

    const fetchAndExtractArchive = async (url, type) => {
        if (type !== 'zip') {
            return { error: `${type.toUpperCase()} 格式需在本地解压，浏览器无法直接处理。请下载后自行解压。` };
        }

        // 第一步：下载压缩包
        let buffer;
        try {
            buffer = await fetchBinary(url);
        } catch (e) {
            netLog('[net] 压缩包下载失败:', url, e.message);
            return { error: `无法下载压缩包 (${e.message})` };
        }

        // 第二步：内联 ZIP 读取器（零外部依赖，优先使用）
        try {
            const txtFiles = await extractZipInline(buffer);
            if (txtFiles.length > 0) return { txtFiles };
        } catch (e) {
            console.warn('[ZIP] 内联解析失败，尝试 JSZip 后备:', e.message);
        }

        // 第三步：JSZip 后备（处理内联读取器不支持的特殊 ZIP 格式）
        try {
            const JSZip = await loadJSZip();
            const blob = new Blob([buffer]);
            const zip = await JSZip.loadAsync(blob);
            const txtFiles = [];
            for (const [filename, file] of Object.entries(zip.files)) {
                if (file.dir) continue;
                if (filename.endsWith('.txt') || filename.endsWith('.TXT')) {
                    try {
                        const content = await file.async('text');
                        txtFiles.push({ filename, content });
                    } catch (e) {
                        txtFiles.push({ filename, content: `[读取失败: ${e.message}]` });
                    }
                }
            }
            return { txtFiles };
        } catch (e) {
            console.error('[ZIP] JSZip 后备也失败:', e.message);
            return { txtFiles: [] };
        }
    };

    let hoverTimeout = null;
    // 悬浮预览同一时间只允许一个在途：鼠标划过一排卡片时，
    // 每个都能触发一次「整页 HTML + DOMParser 解析」（主线程几十毫秒），串起来就是明显卡顿
    let _previewBusy = false;
    const handleMouseEnter = (e, url) => {
        clearTimeout(hoverTimeout);
        hoverTimeout = setTimeout(async () => {
            if (_previewBusy) return;
            // 已经有缓存就直接用，不再显示"正在加载"，减少一次 DOM 替换
            const cached = STATE.threadCache[url];
            tooltip.style.left = (e.clientX + 15) + 'px';
            let topPos = e.clientY + 15;
            if (topPos + 220 > window.innerHeight) topPos = window.innerHeight - 220;
            tooltip.style.top = topPos + 'px';
            tooltip.style.display = 'block';
            if (!cached) tooltip.innerHTML = '<span style="color:#666;font-size:12px;">正在加载预览...</span>';

            _previewBusy = true;
            let data = cached;
            try {
                if (!data) data = await fetchThreadData(url);
            } catch (err) {
                data = null;
            } finally {
                _previewBusy = false;
            }
            if (tooltip.style.display === 'none') return;   // 期间鼠标已经移开
            if (data && data.images.length > 0) {
                tooltip.innerHTML = data.images.map(src => `<img src="${src}" loading="lazy" decoding="async" fetchpriority="low" style="max-width:240px; max-height:200px; object-fit:cover; margin-right:5px; border-radius:3px;">`).join('');
            } else {
                tooltip.innerHTML = '<span style="color:#999;font-size:12px;">无预览图</span>';
            }
        }, 500);
    };

    const handleMouseLeave = () => {
        clearTimeout(hoverTimeout);
        tooltip.style.display = 'none';
        tooltip.innerHTML = '';
    };

    // ============ 标题吸顶的前置修复 ============
    // 只要任一祖先元素的 overflow 不是 visible，它就会成为「滚动容器」，
    // 内部的 position:sticky 会改为相对它吸附（而它本身并不滚动），表现就是吸顶完全失效。
    // 论坛主题里 #wp / .bm / body 等常见 overflow:hidden（清浮动用），就是这个坑的来源。
    // overflow:clip 的裁剪效果与 hidden 一致，但不会产生滚动容器，sticky 才能相对视口生效。
    const stickyStyleBackup = new Map(); // node -> Map(prop -> [value, priority])
    let stickyKnownVisible = new WeakSet();

    const backupStickyProps = (node, props) => {
        if (!stickyStyleBackup.has(node)) stickyStyleBackup.set(node, new Map());
        const m = stickyStyleBackup.get(node);
        props.forEach(p => {
            if (!m.has(p)) m.set(p, [node.style.getPropertyValue(p), node.style.getPropertyPriority(p)]);
        });
    };

    const unblockStickyAncestors = (el) => {
        let node = el;
        while (node && node !== document.documentElement) {
            if (!stickyKnownVisible.has(node)) {
                const cs = getComputedStyle(node);
                const ox = cs.overflowX, oy = cs.overflowY;
                if (ox === 'hidden' || oy === 'hidden') {
                    const props = [];
                    if (ox === 'hidden') props.push('overflow-x');
                    if (oy === 'hidden') props.push('overflow-y');
                    // overflow:hidden 同时会建立 BFC（清浮动/阻止外边距合并），
                    // clip 不会，所以对普通 block 补一个 display:flow-root 保住原有排版效果
                    if (cs.display === 'block') props.push('display');
                    backupStickyProps(node, props);
                    if (ox === 'hidden') node.style.setProperty('overflow-x', 'clip', 'important');
                    if (oy === 'hidden') node.style.setProperty('overflow-y', 'clip', 'important');
                    if (cs.display === 'block') node.style.setProperty('display', 'flow-root', 'important');
                }
                // 无论有没有改过都记下来：改成 clip 之后 overflow 既不是 hidden 也不是 visible，
                // 不记的话每张卡片都会把它重新读一遍 computed style（100 张卡片 = 100 次强制样式计算）
                stickyKnownVisible.add(node);
            }
            node = node.parentElement;
        }
    };

    const restoreStickyAncestors = () => {
        stickyStyleBackup.forEach((props, node) => {
            props.forEach(([value, priority], prop) => {
                if (value) node.style.setProperty(prop, value, priority);
                else node.style.removeProperty(prop);
            });
        });
        stickyStyleBackup.clear();
        // WeakSet 不能清空，只能换一个新的
        stickyKnownVisible = new WeakSet();
    };

    // ============ 吸顶区标题字号 ============
    // 通过 CSS 变量控制，改一次全站卡片生效；用户点标题后面的「字18」按钮循环切换
    const TITLE_FONT_STEPS = [16, 18, 20, 22, 24, 28];
    const applyStickyTitleFont = () => {
        document.documentElement.style.setProperty('--custom-title-fs', STATE.stickyTitleFont + 'px');
    };

    // 图片统一高度：设置里可能存成 "120" 或 "120px"，统一补单位后写到 CSS 变量
    const applyImageHeightVar = () => {
        const v = String(STATE.imageSize || '120px').trim();
        document.documentElement.style.setProperty('--custom-img-h', /^\d+(\.\d+)?$/.test(v) ? v + 'px' : v);
    };
    applyImageHeightVar();
    // 上次选过日志文件的话，尽量接着写（权限还在就直接续写）
    try { restoreLogFile(); } catch (e) {}
    // 优先探测本地日志服务；没开就每 20 秒重试一次（开了之后无需刷新页面）
    probeLogServer().then(ok => {
        if (ok) logToFile('===== v' + SCRIPT_VERSION + ' 已连接日志服务 ' + new Date().toLocaleString() + ' =====\n页面: ' + _pageTag() + ' | 卡顿归因: ' + _attrMode +
            '\n卡死检测: ' + _watchdogState + '\n启动分段(脚本启动后第几毫秒): ' + _bootMarks.join(' ') + ' | 同步启动合计 ' + Math.round(_tBootEnd - _tBoot0) + 'ms');
        setInterval(() => { if (!_logSrvOk) probeLogServer(); }, 20000);
    });
    const setStickyTitleFont = (px) => {
        STATE.stickyTitleFont = Math.max(14, Math.min(30, px));
        saveState('custom_sticky_title_font', STATE.stickyTitleFont);
        applyStickyTitleFont();
        document.querySelectorAll('.custom-fs-btn').forEach(b => { b.innerText = '字' + STATE.stickyTitleFont; });
    };
    const makeFontBtn = () => {
        const btn = document.createElement('span');
        btn.className = 'custom-fs-btn';
        btn.innerText = '字' + STATE.stickyTitleFont;
        btn.title = '点击切换标题字号（当前 ' + STATE.stickyTitleFont + 'px）';
        btn.onclick = (ev) => {
            ev.preventDefault(); ev.stopPropagation();
            // 找到当前字号在循环档位里的下一个（自定义值则回到第一档）
            const idx = TITLE_FONT_STEPS.indexOf(STATE.stickyTitleFont);
            const next = TITLE_FONT_STEPS[(idx + 1) % TITLE_FONT_STEPS.length];
            setStickyTitleFont(next);
            btn.title = '点击切换标题字号（当前 ' + next + 'px）';
            showToast('标题字号：' + next + 'px', 'info');
        };
        return btn;
    };
    applyStickyTitleFont();

    // 标题吸顶容器：把标题链接及其附属标签（勾选框 / 已浏览 / 可复制文本）收进 .custom-card-head，
    // 多列卡片被图片撑得比屏幕更高时，向下滚动标题会一直吸附在顶部
    const ensureCardHead = (tbody, link) => {
        if (!link) return null;
        const inHead = link.closest('.custom-card-head');
        if (inHead) return inHead;
        const cell = link.closest('th.common, th, td');
        if (!cell) return null;
        const head = document.createElement('div');
        head.className = 'custom-card-head';
        cell.insertBefore(head, cell.firstChild);
        // 把单元格里除提取区以外的元素按原顺序搬进来，保证勾选框、标题、各种小标签的相对位置不变
        Array.from(cell.childNodes).forEach(node => {
            if (node === head || node.nodeType !== 1) return;
            if (node.classList.contains('custom-extracted')) return;
            head.appendChild(node);
        });
        // 标题后面挂一个字号调节按钮
        if (link.parentNode === head) link.insertAdjacentElement('afterend', makeFontBtn());
        else head.appendChild(makeFontBtn());
        // 解 overflow 的事交给 applyStickyFix() 统一做：那里对整张表的所有 head 只处理一遍，
        // 放在这里会让每张卡片都跑一次祖先链（100 张 = 600 次 getComputedStyle，实测 65ms）
        return head;
    };

    // 番号搜索条：钉着的标题下面一行（🏷 番号 + 论坛 / 115 / 双搜），点一下就用番号搜索
    // 卡片初始化时就建好，没提取过内容也能直接用
    const ensureCodeBar = (tbody, host) => {
        const head = host || tbody.querySelector('.custom-card-head');
        if (!head) return null;
        const exist = head.querySelector('.custom-code-bar');
        if (exist) return exist;

        const link = findTitleLink(tbody);
        const titleRaw = link ? (link.textContent || '').replace(/\s+/g, ' ').trim() : '';
        const code = extractCode(titleRaw);
        // 没有番号就退回用标题当搜索词（去掉【】方括号这类噪声）
        const keyword = code || titleRaw.replace(/[【】\[\]]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 40);
        if (!keyword) return null;

        const bar = document.createElement('div');
        bar.className = 'custom-code-bar';
        bar.dataset.customStickyPart = 'code';

        if (code) {
            const tag = document.createElement('span');
            tag.className = 'custom-code-tag';
            tag.innerText = '🏷 ' + code;
            tag.title = '从标题识别出的番号，下面的按钮都用它搜索';
            bar.appendChild(tag);
        }

        const mkSearchBtn = (label, tip, bg, onClick) => {
            const b = document.createElement('button');
            b.type = 'button';
            b.innerText = label;
            b.title = tip + '：' + keyword;
            b.style.cssText = `flex:0 0 auto; padding:3px 8px; font-size:12px; line-height:1.35; font-weight:bold; color:#fff; background:${bg}; border:none; border-radius:4px; cursor:pointer; white-space:nowrap;`;
            b.onclick = (ev) => { ev.preventDefault(); ev.stopPropagation(); onClick(); };
            return b;
        };
        bar.appendChild(mkSearchBtn('🔍 论坛', '用番号搜论坛', '#007bff', () => forumSearch(keyword)));
        bar.appendChild(mkSearchBtn('🔗 115', '用番号搜 115', '#21b553', () => search115(keyword)));
        bar.appendChild(mkSearchBtn('🔍+🔗', '论坛 + 115 同时搜索', '#6f42c1', () => searchBoth(keyword)));

        head.appendChild(bar);
        return bar;
    };

    // 在标题链接下方复制一份纯文本：不是链接，点了不会跳转，可直接选中复制
    const ensureTitleCopy = (tbody, link) => {
        if (!link) return;
        const existing = tbody.querySelector('.custom-title-copy');
        if (!STATE.titleCopyEnabled) {
            if (existing) existing.remove();
            return;
        }
        const text = (link.textContent || '').replace(/\s+/g, ' ').trim();
        if (!text) return;
        if (existing) {
            if (existing.textContent !== text) existing.textContent = text;
            return;
        }
        const span = document.createElement('span');
        span.className = 'custom-title-copy';
        span.textContent = text;
        span.title = '可选中复制（不会打开帖子）';
        // 追加到标题所在容器末尾，确保显示在标题下方；「已浏览」标签保持在其前面
        const cell = link.closest('.custom-card-head') || link.closest('th.common, th, td') || link.parentNode;
        const viewedTag = cell.querySelector('.custom-viewed-tag');
        if (viewedTag) cell.insertBefore(span, viewedTag);
        else cell.appendChild(span);
    };

    // 开关切换后，对页面上已有的全部帖子统一应用 / 撤销
    const applyTitleCopy = () => {
        document.querySelectorAll('tbody[id^="normalthread_"]').forEach(tbody => {
            const link = findTitleLink(tbody);
            if (link) ensureTitleCopy(tbody, link);
        });
    };

    const processThreadNode = (tbody) => {
        if (tbody.hasAttribute('data-custom-processed')) return;
        tbody.setAttribute('data-custom-processed', 'true');

        let link = findTitleLink(tbody);
        if (!link) return;

        const title = (link.textContent || '').replace(/\s+/g, ' ').trim();
        const url = link.href;

        // 标题吸顶容器（多列卡片里长帖向下滚动时，标题常驻顶部）
        const cardHead = ensureCardHead(tbody, link);

        const authorNode = tbody.querySelector('td.by cite a');
        const authorName = authorNode ? (authorNode.textContent || '').replace(/\s+/g, ' ').trim() : '';
        let authorUID = '';
        if (authorNode && authorNode.href) {
            try {
                authorUID = new URL(authorNode.href, location.href).searchParams.get('uid');
            } catch(e) {}
        }

        const cb = document.createElement('input');
        cb.type = 'checkbox';
        cb.className = 'custom-thread-checkbox';
        cb.value = url;
        cb.style.cssText = 'width: 16px; height: 16px; margin-right: 8px; vertical-align: middle; cursor: pointer;';
        (cardHead || link.parentNode).insertBefore(cb, link);

        const isKeywordBlocked = STATE.blocked.some(kw => title.includes(kw));
        const isUserBlocked = STATE.blockedUsers.includes(authorName) || (authorUID && STATE.blockedUsers.includes(authorUID));
        const _tid = tidFromHref(url);
        const tidKey = _tid ? 'tid=' + _tid : '';
        const isTidHidden = tidKey ? (HIDDEN_TID_SET.has(tidKey) && !STATE.tempUnhiddenSet.has(tidKey)) : false;

        if (isKeywordBlocked || isUserBlocked || isTidHidden) {
            tbody.classList.add('custom-hidden');
            cb.checked = false;
        } else if (STATE.highlighted.some(kw => title.includes(kw))) {
            tbody.classList.add('custom-highlight');
        }

        if (STATE.readLinks.includes(url)) {
            addViewedTag(link);
        }

        // 标题下方复制一份纯文本，方便直接选中复制（不会触发跳转）
        ensureTitleCopy(tbody, link);

        // 钉着的标题下面补一行番号搜索按钮（排在可复制文本之后，不提取内容也生效）
        if (cardHead) ensureCodeBar(tbody, cardHead);

        // 作者/热度/回复/版块 收进吸顶区：卡片被图片撑到上千像素后，
        // 这几格留在表格行底部会离标题很远，滚到图片区就完全看不到作者了
        if (cardHead) {
            const _table = tbody.closest('table');
            const _tr = tbody.querySelector('tr');
            if (_table && _table.classList.contains('custom-grid-mode') && _tr) {
                const _metaCells = ['td.by', 'td.frm', 'td.num']
                    .map(sel => Array.from(_tr.children).find(c => c.matches && c.matches(sel)))
                    .filter(Boolean);
                if (_metaCells.length) {
                    const metaLine = document.createElement('div');
                    metaLine.className = 'custom-meta-line';
                    _metaCells.forEach(c => metaLine.appendChild(c));
                    const anchor = cardHead.querySelector('.custom-title-copy')
                        || cardHead.querySelector('.custom-code-bar');
                    if (anchor) cardHead.insertBefore(metaLine, anchor);
                    else cardHead.appendChild(metaLine);
                }
            }
        }

        // 拖选文字时不再误触发跳转
        let _downX = 0, _downY = 0;
        link.addEventListener('mousedown', (e) => { _downX = e.clientX; _downY = e.clientY; });

        link.addEventListener('click', (e) => {
            const moved = Math.abs(e.clientX - _downX) > 6 || Math.abs(e.clientY - _downY) > 6;
            const sel = window.getSelection();
            if (moved || (sel && sel.toString().trim().length > 0)) {
                e.preventDefault();
                return;
            }
            markAsRead(url);
            addViewedTag(link);
        });

        link.addEventListener('mouseenter', (e) => handleMouseEnter(e, url));
        link.addEventListener('mouseleave', handleMouseLeave);
        link.addEventListener('mousemove', (e) => {
            if (tooltip.style.display === 'block') {
                tooltip.style.left = (e.clientX + 15) + 'px';
                tooltip.style.top = (e.clientY + 15) + 'px';
            }
        });
    };

    const reapplyFilters = () => {
        document.querySelectorAll('tbody[id^="normalthread_"]').forEach(tbody => {
            let link = findTitleLink(tbody);
            if (!link) return;
            const title = (link.textContent || '').replace(/\s+/g, ' ').trim();

            const authorNode = tbody.querySelector('td.by cite a');
            const authorName = authorNode ? (authorNode.textContent || '').replace(/\s+/g, ' ').trim() : '';
            let authorUID = '';
            if (authorNode && authorNode.href) {
                try { authorUID = new URL(authorNode.href, location.href).searchParams.get('uid'); } catch(e) {}
            }

            tbody.classList.remove('custom-hidden', 'custom-highlight');

            const isKeywordBlocked = STATE.blocked.some(kw => title.includes(kw));
            const isUserBlocked = STATE.blockedUsers.includes(authorName) || (authorUID && STATE.blockedUsers.includes(authorUID));
            const url = link.href;
            const _tid = tidFromHref(url);
            const tidKey = _tid ? 'tid=' + _tid : '';
        const isTidHidden = tidKey ? (HIDDEN_TID_SET.has(tidKey) && !STATE.tempUnhiddenSet.has(tidKey)) : false;

            if (isKeywordBlocked || isUserBlocked || isTidHidden) {
                tbody.classList.add('custom-hidden');
                let cb = tbody.querySelector('.custom-thread-checkbox');
                if (cb) cb.checked = false;
            } else if (STATE.highlighted.some(kw => title.includes(kw))) {
                tbody.classList.add('custom-highlight');
            }
        });
    };

    // ================= 页面初始化与 DOM 监听 =================
    // 卡片初始化分帧执行：长列表（无缝翻页叠加后常常上百张）一次性处理会形成几百毫秒的长任务，
    // 期间点击没反应、渲染只出来一半，这里改成每帧只处理一小批
    const _nodeQueue = [];
    let _nodeQueueRaf = 0;
    const _flushStats = { batches: 0, cards: 0, total: 0, max: 0 };
    // 后台标签页里 requestAnimationFrame 不触发，退化成 setTimeout，避免卡片一直没被处理
    const _queueTick = (fn) => document.hidden ? setTimeout(fn, 16) : requestAnimationFrame(fn);
    const _flushNodeQueue = () => {
        _nodeQueueRaf = 0;
        const t0 = performance.now();
        const _sp = _spanStart('flushQueue');
        let n = 0;
        while (_nodeQueue.length && n < 5 && performance.now() - t0 < 8) {
            const tb = _nodeQueue.shift();
            n++;
            try { processThreadNode(tb); } catch (err) { console.error('[自定义] 处理卡片失败', err); }
        }
        _sp.label = 'flushQueue(' + n + '张)';
        _spanEnd(_sp);
        // 不再每批记一行（100 张卡片要刷 20 行，把真正有用的归因记录淹没）：
        // 攒着，等队列清空时汇总成一行
        if (n > 0) {
            const _cost = Math.round(performance.now() - t0);
            _flushStats.batches++;
            _flushStats.cards += n;
            _flushStats.total += _cost;
            if (_cost > _flushStats.max) _flushStats.max = _cost;
            if (_nodeQueue.length === 0) {
                perfMark('flushQueue', '完成 ' + _flushStats.cards + ' 张 / ' + _flushStats.batches + ' 批，累计 ' + _flushStats.total +
                    'ms，最大单批 ' + _flushStats.max + 'ms');
                _flushStats.batches = 0; _flushStats.cards = 0; _flushStats.total = 0; _flushStats.max = 0;
            }
        }
        if (_nodeQueue.length) _nodeQueueRaf = _queueTick(_flushNodeQueue);
    };
    const scheduleThreadNode = (tb) => {
        if (!tb || tb.nodeType !== 1) return;
        if (tb.hasAttribute && tb.hasAttribute('data-custom-processed')) return;
        if (_nodeQueue.indexOf(tb) >= 0) return;
        _nodeQueue.push(tb);
        if (!_nodeQueueRaf) _nodeQueueRaf = _queueTick(_flushNodeQueue);
    };


    // 排行榜（misc.php?mod=ranklist）：帖子是普通 <tr>，没有 tbody[id^=normalthread_]，
    // 所有按 tbody 写的逻辑都碰不到它。这里把每个帖子行单独包一层 tbody 并补上
    // forumdisplay 的语义 class（th.common / td.num），后面的卡片网格、吸顶标题、
    // 勾选框、提取、多列就全部原样复用了，不用再写第二套。
    const wrapRanklistRows = () => {
        const table = document.querySelector('div.tl table');
        if (!table || table.id === 'threadlisttableid') return 0;
        // 关键：100 行要插 100 个 tbody、搬 100 个 tr。不隐藏的话每次插入都触发一次布局，
        // 实测这一步单独就吃掉 375ms（日志里 789ms 时刻那条，卡片数还是 0）
        const _prevDisplay = table.style.display;
        table.style.display = 'none';
        const rows = Array.from(table.querySelectorAll('tr')).filter(tr =>
            !tr.classList.contains('th') && tr.querySelector('th a[href*="viewthread"]')
        );
        let n = 0;
        // 新 tbody 必须插到 table 里（旧 tbody 的兄弟位置），插进旧 tbody 里会变成嵌套 tbody，
        // 那样 `table.custom-grid-mode > tbody` 的卡片样式一条都匹配不上
        const _lastInserted = new Map();
        rows.forEach(tr => {
            if (tr.closest('tbody[id^="normalthread_"]')) return;
            const oldTb = tr.parentNode;
            if (!oldTb || oldTb.tagName !== 'TBODY') return;
            const a = tr.querySelector('th a[href*="viewthread"]');
            const tid = tidFromHref(a.getAttribute('href'));
            if (!tid) return;
            const th = tr.querySelector('th');
            if (th && !th.classList.contains('common')) th.classList.add('common');
            // 最后一列是热度/回复数，补个 num 让它按卡片右下角排版
            const cells = Array.from(tr.children).filter(c => c.tagName === 'TD');
            const lastCell = cells[cells.length - 1];
            if (lastCell && !lastCell.className) lastCell.classList.add('num');
            const tb = document.createElement('tbody');
            tb.id = 'normalthread_' + tid;
            const anchor = _lastInserted.get(oldTb) || oldTb;
            anchor.parentNode.insertBefore(tb, anchor.nextSibling);
            _lastInserted.set(oldTb, tb);
            tb.appendChild(tr);
            n++;
        });
        table.style.display = _prevDisplay;
        return n;
    };
    let _sp = _spanStart('wrapRanklistRows');
    const _wrapN = wrapRanklistRows();
    _spanEnd(_sp);
    const _ranklistWrapped = _wrapN > 0;
    bootMark('包表格');
    perfMark('wrapRanklistRows', 'rows=' + _wrapN);

    _sp = _spanStart('initNodes');
    const _initNodes = Array.from(document.querySelectorAll('tbody[id^="normalthread_"]'));
    if (_initNodes.length <= 40) {
        // 首屏卡片不多时直接同步处理，避免样式晚一帧闪一下
        _sp.label = 'processThreadNode×' + _initNodes.length;
        _initNodes.forEach(processThreadNode);
    } else {
        _sp.label = 'initNodes(' + _initNodes.length + '张入队)';
        _initNodes.forEach(scheduleThreadNode);
    }
    _spanEnd(_sp);
    perfMark('initNodes', 'cards=' + _initNodes.length + ' mode=' + (_initNodes.length <= 40 ? 'sync' : 'queue'));

    const observer = new MutationObserver((mutationsList) => {
        for (let mutation of mutationsList) {
            if (mutation.type === 'childList' && mutation.addedNodes.length > 0) {
                mutation.addedNodes.forEach(node => {
                    if (node.nodeType === 1) {
                        if (node.tagName === 'TBODY' && node.id && node.id.startsWith('normalthread_')) {
                            scheduleThreadNode(node);
                        } else if (node.querySelectorAll) {
                            node.querySelectorAll('tbody[id^="normalthread_"]').forEach(scheduleThreadNode);
                        }
                    }
                });
            }
        }
    });


    // 兼容 forumdisplay / guide / 其他列表页的不同容器
    const threadListContainer = (() => {
        // 优先匹配 forumdisplay 页的表格
        let c = document.querySelector('#threadlisttableid');
        if (c) return c;
        // guide 等页面：通过 tbody 定位容器
        const tbody = document.querySelector('tbody[id^="normalthread_"]');
        if (tbody) {
            // tbody 的父级 table/div（向上找最近的 table，找不到就用 tbody 的父级）
            c = tbody.closest('table') || tbody.parentNode;
            return c;
        }
        return null;
    })();
    if (threadListContainer) {
        observer.observe(threadListContainer, { childList: true, subtree: true });
    }

    // 探测顶部固定导航栏（#nv 等）的高度，作为吸顶偏移，避免标题被导航栏压住
    const _TOP_BAR_SELS = ['#nv', '#hd', '.hdc', '#toptb', 'header', '.header', '.navbar'];
    let _topBarEls = null;
    const detectTopBarHeight = () => {
        // 选择器结果缓存起来：滚动时这个方法每秒会被调用几十次，
        // 每次都跑 7 次 querySelector + getComputedStyle 太浪费
        if (!_topBarEls || _topBarEls.some(el => !el.isConnected)) {
            _topBarEls = _TOP_BAR_SELS.map(sel => document.querySelector(sel)).filter(Boolean);
        }
        let h = 0;
        for (const el of _topBarEls) {
            const cs = getComputedStyle(el);
            if (cs.position !== 'fixed' && cs.position !== 'sticky') continue;
            const r = el.getBoundingClientRect();
            if (r.height < 8 || r.height > 200) continue;
            if (r.top > 4 || r.bottom < 8) continue;
            h = Math.max(h, Math.round(r.bottom));
        }
        return h;
    };

    // 顶部导航栏的高度是"滚动后才固定"的（Discuz 皮肤常见做法），所以要跟着滚动实时更新
    let _stickyTopBound = false;
    const bindStickyTopWatcher = () => {
        if (_stickyTopBound) return;
        _stickyTopBound = true;
        let raf = 0;
        const update = () => {
            raf = 0;
            const h = detectTopBarHeight();
            const val = (h > 0 ? h + 4 : 0) + 'px';
            document.querySelectorAll('table.custom-grid-mode, div.custom-search-grid, div.slst').forEach(t => {
                if (t.style.getPropertyValue('--custom-sticky-top') !== val) {
                    t.style.setProperty('--custom-sticky-top', val);
                }
            });
        };
        let _lastTopBarTs = 0;
        window.addEventListener('scroll', () => {
            const now = performance.now();
            if (now - _lastTopBarTs < 120) return;
            _lastTopBarTs = now;
            if (!raf) raf = requestAnimationFrame(update);
        }, { passive: true });
        window.addEventListener('resize', update);
    };

    // 每张卡片的标题容器、以及表格外层的包裹层都要检查一遍
    const applyStickyFix = (table) => {
        if (!table) return;
        // 吸顶偏移 = 顶部固定导航栏高度 + 4px 间隙
        const navH = detectTopBarHeight();
        table.style.setProperty('--custom-sticky-top', (navH > 0 ? navH + 4 : 0) + 'px');
        bindStickyTopWatcher();
        unblockStickyAncestors(table);
        table.querySelectorAll('.custom-card-head').forEach(h => unblockStickyAncestors(h));
    };

    // 排障用：控制台执行 __customStickyDebug() 可查看标题到根元素的 overflow 链
    window.__customStickyDebug = () => {
        const head = document.querySelector('.custom-card-head');
        if (!head) return '[x] 页面上没有 .custom-card-head（多列布局是否已开启？）';
        const rows = [];
        let n = head;
        while (n && n.nodeType === 1) {
            const cs = getComputedStyle(n);
            const cls = typeof n.className === 'string' && n.className.trim()
                ? '.' + n.className.trim().split(/\s+/).join('.') : '';
            rows.push(`${n.tagName.toLowerCase()}${n.id ? '#' + n.id : ''}${cls}  |  position:${cs.position}  overflow:${cs.overflowX}/${cs.overflowY}  display:${cs.display}`);
            n = n.parentElement;
        }
        return rows.join('\n');
    };

    // ================= 搜索页（search.php）卡片化 =================
    // 搜索结果不是列表页那套 tbody 表格，而是：
    //   div#threadlist.slst > ul > li.pbw[id=tid]
    //     h3.xs3 > a（标题，带 highlight 参数）
    //     p.xg1（回复/查看数）、p（摘要）、p（时间 - 作者 - 版块）
    // 本身没有任何图片/下载链接，所以这里把 li 当卡片：多列排布 + 勾选后提取图片与链接
    const searchRoot = () => document.querySelector('div.slst#threadlist') || document.querySelector('div.slst');

    // 搜索页也吃「列表多列」这一套设置（列数、总开关、吸顶开关）
    const applySearchColumns = () => {
        const root = searchRoot();
        if (!root) return;
        if (!STATE.listMultiColumn) {
            root.classList.remove('custom-search-grid');
            root.style.removeProperty('--custom-cols');
            restoreStickyAncestors();
            // 单列也吸顶：写吸顶偏移 + 解开阻断 sticky 的 overflow（和一览页的单列同一套做法）
            const _navH = detectTopBarHeight();
            root.style.setProperty('--custom-sticky-top', (_navH > 0 ? _navH + 4 : 0) + 'px');
            bindStickyTopWatcher();
            root.querySelectorAll('.custom-search-card').forEach(card => {
                card.classList.toggle('custom-no-sticky', !STATE.stickyHeadEnabled);
                const h3 = card.querySelector('h3.custom-search-head');
                if (h3 && STATE.stickyHeadEnabled) { try { unblockStickyAncestors(h3); } catch (e) {} }
            });
            return;
        }
        const cols = Math.max(2, Math.min(5, parseInt(STATE.listColumns, 10) || 3));
        root.style.setProperty('--custom-cols', String(cols));
        root.classList.add('custom-search-grid');
        const navH = detectTopBarHeight();
        root.style.setProperty('--custom-sticky-top', (navH > 0 ? navH + 4 : 0) + 'px');
        bindStickyTopWatcher();
        root.querySelectorAll('.custom-search-card').forEach(card => {
            card.classList.toggle('custom-no-sticky', !STATE.stickyHeadEnabled);
        });
    };

    const processSearchCard = (li) => {
        if (!li || li.nodeType !== 1 || li.hasAttribute('data-custom-processed')) return;
        const link = li.querySelector('h3 a[href*="viewthread"]') || li.querySelector('h3 a');
        if (!link) return;
        li.setAttribute('data-custom-processed', 'true');
        li.classList.add('custom-search-card');
        li.classList.toggle('custom-no-sticky', !STATE.stickyHeadEnabled);

        const h3 = li.querySelector('h3');
        if (h3) {
            h3.classList.add('custom-search-head');
            if (!h3.querySelector('.custom-thread-checkbox')) {
                const cb = document.createElement('input');
                cb.type = 'checkbox';
                cb.className = 'custom-thread-checkbox';
                cb.value = link.href;
                cb.style.cssText = 'width:15px;height:15px;margin-right:6px;vertical-align:middle;cursor:pointer;';
                h3.insertBefore(cb, h3.firstChild);
            }
            // 卡片高过屏幕时标题吸顶（与一览页同一套偏移）；单列、多列都要解一次 overflow
            if (STATE.stickyHeadEnabled) { try { unblockStickyAncestors(h3); } catch (e) {} }
        }

        addViewedTag(link);

        // 拖选文字时不误跳转
        let _dx = 0, _dy = 0;
        link.addEventListener('mousedown', (e) => { _dx = e.clientX; _dy = e.clientY; });
        link.addEventListener('click', (e) => {
            const moved = Math.abs(e.clientX - _dx) > 6 || Math.abs(e.clientY - _dy) > 6;
            const sel = window.getSelection();
            if (moved || (sel && sel.toString().trim().length > 0)) { e.preventDefault(); return; }
            markAsRead(link.href);
            addViewedTag(link);
        });
    };

    const initSearchPage = () => {
        const root = searchRoot();
        if (!root) return;
        const list = root.querySelector('ul');
        if (!list) return;
        applySearchColumns();
        Array.from(list.children).forEach(li => { if (li.tagName === 'LI') processSearchCard(li); });
    };

    // 搜索页单卡提取：图片 + 磁力/ed2k/种子链接（复用一览页的抓取与推送能力）
    const extractSearchCard = async (cb, card) => {
        if (card.querySelector('.custom-extracted')) return;
        const url = cb.value;
        cb.disabled = true;
        const box = document.createElement('div');
        box.className = 'custom-extracted custom-search-extracted';
        box.style.cssText = 'margin-top:8px; display:flex; flex-direction:column; gap:8px; max-width:100%; overflow:hidden; box-sizing:border-box;';
        box.innerHTML = '<div style="font-size:12px;color:#888;">正在提取...</div>';
        card.appendChild(box);

        const data = await fetchThreadData(url);
        if (!data) {
            box.remove();
            cb.disabled = false;
            showToast('❌ 提取失败：这个帖子打不开（可能要权限）', 'error');
            return;
        }
        box.innerHTML = '';

        // ---- 图片 ----
        // 搜索结果是列表性质，封面图放在窄卡片里又大又占地方，默认不显示（设置里「🖼 搜索页显示图片」可开）
        if (STATE.searchShowImage && data.images.length > 0) {
            const imgWrap = document.createElement('div');
            if (STATE.imageDisplayMode === 'scroll') {
                imgWrap.style.cssText = 'overflow-x:auto; white-space:nowrap; padding:4px 0;';
                data.images.forEach((src, i) => {
                    const img = document.createElement('img');
                    img.loading = 'lazy'; img.decoding = 'async'; img.fetchPriority = 'low'; img.src = src;
                    img.dataset.idx = i;
                    img.style.cssText = 'max-height:120px; max-width:100%; object-fit:cover; border-radius:4px; margin-right:6px; cursor:pointer; display:inline-block; vertical-align:top;';
                    imgWrap.appendChild(img);
                });
            } else {
                // 搜索页卡片比一览页宽，堆叠模式下原尺寸大图会把卡片撑到 800px+，
                // 这里用 max-width + max-height 双约束（width/height:auto 才能保比例不拉伸）
                imgWrap.style.cssText = 'text-align:center;';
                imgWrap.innerHTML = data.images.map((src, i) => `<img src="${src}" loading="lazy" decoding="async" fetchpriority="low" data-idx="${i}" style="max-width:100%; max-height:220px; width:auto; height:auto; border-radius:4px; margin:0 auto 6px; cursor:pointer; display:block;">`).join('');
            }
            imgWrap.addEventListener('click', (e) => {
                if (e.target.tagName === 'IMG') {
                    e.preventDefault(); e.stopPropagation();
                    openLightbox(data.images, parseInt(e.target.dataset.idx, 10));
                }
            });
            box.appendChild(imgWrap);
        }

        // ---- 链接 ----
        // 种子是对象 {href,name}，必须先转磁力（一览页也是这么做的），否则会渲染成 [object Object]
        const links = [...data.magnets, ...data.ed2ks];
        // 同样受「单帖附件上限」约束：搜索页经常一次全选提取，合集帖能瞬间打出上百请求
        const _budget = Math.max(1, parseInt(STATE.attachLimit, 10) || 12);
        for (const t of data.torrents.slice(0, _budget)) {
            try {
                const r = await torrentToMagnet(t.href);
                if (r && r.magnet && !links.includes(r.magnet)) links.push(r.magnet);
            } catch (err) { /* 单个种子转磁力失败不影响其他链接 */ }
        }
        // TXT 附件里常直接贴磁力，顺手捞一遍（最多 3 个，别拖慢整页全选提取）
        const _txtTargets = (data.txts || []).slice(0, Math.min(3, _budget));
        for (const txt of _txtTargets) {
            try {
                const content = await fetchTxtContent(txt.href, url);
                if (!content) continue;
                const foundMagnet = content.match(/magnet:\?xt=urn:btih:[0-9a-zA-Z]{32,40}/gi) || [];
                const foundEd2k = content.match(/ed2k:\/\/\|file\|[^|]+\|\d+\|[a-fA-F0-9]{32}\|/gi) || [];
                [...foundMagnet, ...foundEd2k].forEach(one => { if (!links.includes(one)) links.push(one); });
            } catch (err) { /* 读不到就算了 */ }
        }
        if (links.length > 0) {
            const linkWrap = document.createElement('div');
            linkWrap.style.cssText = 'border:1px solid #dee2e6; border-radius:4px; padding:8px; background:#fdfdfd;';
            const info = document.createElement('div');
            info.style.cssText = 'font-size:12px; font-weight:bold; color:#495057; margin-bottom:6px;';
            const _fromTxt = Math.max(0, links.length - data.magnets.length - data.ed2ks.length - data.torrents.length);
            info.textContent = `🔗 链接 (共 ${links.length} 条${_fromTxt > 0 ? `，TXT 里另有 ${_fromTxt} 条` : ''})`;
            linkWrap.appendChild(info);

            const btnRow = document.createElement('div');
            btnRow.style.cssText = 'display:flex; gap:4px; flex-wrap:wrap; margin-bottom:6px;';
            const copyBtn = document.createElement('button');
            copyBtn.type = 'button';
            copyBtn.textContent = '复制全部';
            copyBtn.style.cssText = 'font-size:12px; cursor:pointer; padding:4px 12px; background:#6c757d; color:#fff; border:none; border-radius:3px; font-weight:bold;';
            copyBtn.onclick = (ev) => {
                ev.preventDefault(); ev.stopPropagation();
                navigator.clipboard.writeText(links.join('\n')).then(() => {
                    copyBtn.textContent = '已复制';
                    setTimeout(() => { copyBtn.textContent = '复制全部'; }, 2000);
                });
            };
            btnRow.appendChild(copyBtn);

            const pushBtn = document.createElement('button');
            pushBtn.type = 'button';
            pushBtn.textContent = '☁️ 一键推送全部';
            pushBtn.style.cssText = 'font-size:12px; cursor:pointer; padding:4px 12px; background:#fd7e14; color:#fff; border:none; border-radius:3px; font-weight:bold;';
            pushBtn.onclick = (ev) => { ev.preventDefault(); ev.stopPropagation(); offline115PushLinks(links, pushBtn, { logTag: '搜索结果推送' }); };
            btnRow.appendChild(pushBtn);

            const titleEl = card.querySelector('h3 a');
            const cardTitle = titleEl ? (titleEl.innerText || '').trim().replace(/\s+/g, ' ') : '';
            btnRow.appendChild(offline115MakeTitleBtn(pushBtn, links, cardTitle, '☁️ 推送+标题'));
            linkWrap.appendChild(btnRow);

            // 逐行：内容 + 复制
            const listDiv = document.createElement('div');
            listDiv.style.cssText = 'max-height:160px; overflow-y:auto; display:flex; flex-direction:column; gap:3px;';
            links.forEach(one => {
                const row = document.createElement('div');
                row.style.cssText = 'display:flex; align-items:center; gap:4px; min-width:0;';
                const span = document.createElement('span');
                span.textContent = one;
                span.title = one;
                span.style.cssText = 'flex:1 1 auto; min-width:0; font-size:11px; color:#666; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;';
                row.appendChild(span);
                const oneBtn = document.createElement('button');
                oneBtn.type = 'button';
                oneBtn.textContent = '复制';
                oneBtn.style.cssText = 'flex:0 0 auto; font-size:11px; padding:2px 6px; cursor:pointer; background:#e9ecef; border:1px solid #ced4da; border-radius:3px;';
                oneBtn.onclick = (ev) => {
                    ev.preventDefault(); ev.stopPropagation();
                    navigator.clipboard.writeText(one).then(() => {
                        oneBtn.textContent = '✓';
                        setTimeout(() => { oneBtn.textContent = '复制'; }, 1500);
                    });
                };
                row.appendChild(oneBtn);
                listDiv.appendChild(row);
            });
            linkWrap.appendChild(listDiv);
            box.appendChild(linkWrap);
        }

        // ---- 隐藏内容/购买主题提示 ----
        if (data.locked) {
            const tip = document.createElement('div');
            tip.style.cssText = 'font-size:12px; color:#856404; background:#fffdf5; border:1px solid #ffc107; border-radius:4px; padding:6px 8px;';
            tip.textContent = '🔒 ' + (data.locked.message || '部分内容需要回复/购买后才能查看');
            box.appendChild(tip);
        }

        if (!box.children.length) {
            box.innerHTML = `<div style="font-size:12px;color:#999;">这个帖子里没有可提取的${STATE.searchShowImage ? '图片或' : ''}下载链接</div>`;
        }
        cb.disabled = false;
    };

    // 列表页多列布局：给容器加 class 并写入列数变量
    const applyListColumns = () => {
        const _tCols0 = performance.now();
        const table = threadListContainer;
        // 搜索页没有 tbody 表格，改走 sLst 卡片布局
        if (!table || table.tagName !== 'TABLE') {
            applySearchColumns();
            return;
        }
        const cols = Math.max(2, Math.min(5, parseInt(STATE.listColumns, 10) || 3));
        // 总开关关闭 → 回到原始表格
        if (!STATE.listMultiColumn) {
            table.classList.remove('custom-grid-mode');
            table.style.removeProperty('--custom-cols');
            restoreStickyAncestors();
            fixTableColumnWidths();
            // 单列同样要吸顶：设吸顶偏移 + 解开阻断 sticky 的 overflow
            table.classList.toggle('custom-no-sticky', !STATE.stickyHeadEnabled);
        table.classList.toggle('custom-no-cv', STATE.cvOptimize === false);
            applyStickyFix(table);
            perfMark('applyListColumns', 'single cost=' + Math.round(performance.now() - _tCols0) + 'ms');
            return;
        }
        const oldColgroup = table.querySelector('colgroup[data-custom-colgroup]');
        if (oldColgroup) oldColgroup.remove();
        table.style.setProperty('--custom-cols', String(cols));
        table.classList.add('custom-grid-mode');
        // 吸顶开关（卡顿时可以在设置里关掉，交给浏览器省下 sticky 计算）
        table.classList.toggle('custom-no-sticky', !STATE.stickyHeadEnabled);
        table.classList.toggle('custom-no-cv', STATE.cvOptimize === false);
        // 解开阻断 sticky 的 overflow:hidden（表格本身 + 外层包裹层 + 每张卡片的标题容器）
        applyStickyFix(table);
        perfMark('applyListColumns', 'multi cols=' + cols + ' cost=' + Math.round(performance.now() - _tCols0) + 'ms');
    };

    // 修复表格列宽：插入 <colgroup> 避免第一页全部隐藏时 table-layout:fixed 列宽塌缩
    const fixTableColumnWidths = () => {
        const table = threadListContainer;
        if (!table || table.tagName !== 'TABLE') return;
        // 多列网格模式下由弹性宽度接管，不能再插 colgroup
        if (table.classList.contains('custom-grid-mode')) return;

        // 找任意帖子行（含隐藏的）确定列结构
        const anyRow = table.querySelector('tbody[id^="normalthread_"] tr');
        if (!anyRow) return;

        // 移除旧的修复
        const oldColgroup = table.querySelector('colgroup[data-custom-colgroup]');
        if (oldColgroup) oldColgroup.remove();

        const cells = anyRow.children;
        const colgroup = document.createElement('colgroup');
        colgroup.setAttribute('data-custom-colgroup', '1');

        // Discuz! 预设列宽映射
        const CLASS_WIDTHS = {
            icn: '25px',
            by: '105px',
            num: '60px',
            frm: '150px',
            o: '20px'
        };

        for (const cell of cells) {
            const col = document.createElement('col');
            for (const [cls, w] of Object.entries(CLASS_WIDTHS)) {
                if (cell.classList.contains(cls)) {
                    col.style.width = w;
                    break;
                }
            }
            // .common / th 不设宽度 → table-layout:fixed 自动分配剩余空间
            colgroup.appendChild(col);
        }

        table.insertBefore(colgroup, table.firstChild);
    };
    _sp = _spanStart('fixTableColumnWidths+applyListColumns');
    fixTableColumnWidths();
    applyListColumns();
    _spanEnd(_sp);
    // 卡片初始化时（_initNodes）可能还没进入多列模式、有的 tbody 还没建好，
    // 这里布局稳定后再把隐藏/高亮应用一遍，免得隐藏记录"看起来没生效"
    try { reapplyFilters(); } catch (e) {}
    // 搜索页：把 li.pbw 变成卡片（多列 + 勾选 + 提取）
    initSearchPage();
    bootMark('多列+搜索页');
    // 面板与各个按钮区的搭建在后面，由脚本末尾的 bootMark('面板') 记

    // ================= 无缝翻页逻辑 =================
    const autoLoadNextPage = async () => {
        // 搜索页结果不是 tbody 结构，走了也插不进来，直接跳过
        if (!threadListContainer || searchRoot()) return;
        // 排行榜的行是现场包出来的 tbody，翻页取回来的仍是裸 tr，插不进来
        if (_ranklistWrapped) return;
        if (!STATE.autoLoadNextPage || STATE.isLoadingNextPage || !STATE.nextPageUrl) return;
        STATE.isLoadingNextPage = true;

        try {
            const res = await fetch(STATE.nextPageUrl);
            const text = await res.text();
            const doc = new DOMParser().parseFromString(text, 'text/html');

            const newThreads = doc.querySelectorAll('tbody[id^="normalthread_"]');
            // 拿回来的页面里没有帖子行（排行榜这种表结构不同的页面）→ 别再往下翻，
            // 否则每滚到底就白发一次请求、还什么都不插进去
            if (newThreads.length === 0) { STATE.nextPageUrl = null; return; }
            newThreads.forEach(tbody => {
                threadListContainer.appendChild(tbody);
            });

            // 重新应用列宽修复（新增行后确保 colgroup 正确）
            fixTableColumnWidths();

            const nextBtn = doc.querySelector('a.nxt');
            STATE.nextPageUrl = nextBtn ? nextBtn.href : null;

            // 自动全选并提取新加载的帖子（与启动时行为一致）
            if (STATE.autoExtractOnLoad && newThreads.length > 0) {
                setTimeout(() => {
                    // 只选可见帖子，然后触发提取（已提取的会被 extractSingleThread 自动跳过）
                    document.querySelectorAll('tbody[id^="normalthread_"]:not(.custom-hidden) .custom-thread-checkbox').forEach(cb => {
                        cb.checked = true;
                    });
                    const checkedCbs = document.querySelectorAll('.custom-thread-checkbox:checked');
                    if (checkedCbs.length > 0) btnExtract.click();
                }, 300);
            }
        } catch (e) {
            console.error('加载下一页失败', e);
        } finally {
            STATE.isLoadingNextPage = false;
        }
    };

    // 滚动到底自动加载下一页：合并到一帧、并且加冷却时间，
    // 避免滚动过程中每帧都读一次 offsetHeight（强制布局）+ 连续触发 fetch
    let _nextPageRaf = 0;
    let _nextPageStamp = 0;
    window.addEventListener('scroll', () => {
        if (!STATE.autoLoadNextPage) return;
        if (_nextPageRaf) return;
        _nextPageRaf = requestAnimationFrame(() => {
            _nextPageRaf = 0;
            const now = Date.now();
            if (now - _nextPageStamp < 600) return;   // 冷却：翻页后 0.6s 内不重复触发
            const docH = document.documentElement.scrollHeight;
            if (window.innerHeight + window.scrollY >= docH - 800) {
                _nextPageStamp = now;
                autoLoadNextPage();
            }
        });
    }, { passive: true });

    // ================= 一次性加载多页 =================
    const bulkLoadPages = async (pageCount) => {
        if (STATE.isLoadingNextPage) return;
        // 排行榜的帖子行不是真 tbody，翻页内容插不进来
        if (_ranklistWrapped) { showToast('排行榜页面不支持批量翻页', 'error'); return 0; }
        STATE.isLoadingNextPage = true;

        let nextUrl = document.querySelector('a.nxt')?.href;
        if (!nextUrl) {
            showToast('没有更多页面了', 'error');
            STATE.isLoadingNextPage = false;
            return 0;
        }

        let totalLoaded = 0;
        let totalSkipped = 0;
        let pagesLoaded = 0;

        const updateBtnProgress = (text) => {
            if (typeof btnBulkLoad !== 'undefined' && btnBulkLoad) {
                btnBulkLoad.innerText = text;
            }
        };

        // 从 URL 提取页码
        const extractPageNum = (url) => {
            try {
                const u = new URL(url, location.href);
                const p = u.searchParams.get('page');
                if (p) return parseInt(p);
                const m = u.pathname.match(/[-_](\d+)\.html?$/);
                if (m) return parseInt(m[1]);
            } catch(e) {}
            return null;
        };

        let firstPageNum = null;
        let lastPageNum = null;
        const pageCountNum = pageCount || STATE.bulkLoadPageCount;

        // 推断当前页码（用于分隔线"以上"标注）
        let currentPageNum = null;
        const firstNextPage = extractPageNum(nextUrl);
        if (firstNextPage !== null) {
            currentPageNum = firstNextPage - 1;
        } else {
            // 兜底：从当前页面 URL 提取
            currentPageNum = extractPageNum(location.href);
        }
        let prevPageNum = currentPageNum; // 上一页页码，初始为当前页

        for (let i = 0; i < pageCountNum; i++) {
            if (!nextUrl) break;

            updateBtnProgress('⏳ 加载中... (' + (i + 1) + '/' + pageCountNum + ')');

            // 从即将 fetch 的 URL 提取真实页码
            const pageNum = extractPageNum(nextUrl);
            if (pageNum !== null) {
                if (firstPageNum === null) firstPageNum = pageNum;
                lastPageNum = pageNum;
            }

            try {
                const res = await fetch(nextUrl);
                const text = await res.text();
                const doc = new DOMParser().parseFromString(text, 'text/html');

                let skippedHidden = 0;
                let loadedThisPage = 0;
                const newThreads = doc.querySelectorAll('tbody[id^="normalthread_"]');

                newThreads.forEach(tbody => {
                    const link = findTitleLink(tbody);
                    if (link) {
                        const _tid = tidFromHref(link.href);
                        if (_tid && HIDDEN_TID_SET.has('tid=' + _tid)) {
                            skippedHidden++;
                            return;
                        }
                    }
                    threadListContainer.appendChild(tbody);
                    totalLoaded++;
                    loadedThisPage++;
                });
                totalSkipped += skippedHidden;
                pagesLoaded++;

                // 每页分隔线，"以上为第X页，以下为第Y页"
                const aboveNum = prevPageNum;
                const belowNum = pageNum;
                let sepLabel;
                if (aboveNum !== null && belowNum !== null) {
                    sepLabel = '以上为第 ' + aboveNum + ' 页，以下为第 ' + belowNum + ' 页';
                } else if (belowNum !== null) {
                    sepLabel = '以下为第 ' + belowNum + ' 页';
                } else {
                    sepLabel = '以下为第 ' + pagesLoaded + ' 页';
                }
                if (loadedThisPage === 0 && skippedHidden > 0) {
                    sepLabel += '（全部已隐藏）';
                }

                const sepTbody = document.createElement('tbody');
                sepTbody.className = 'custom-page-separator';
                const sepTr = document.createElement('tr');
                const sepTd = document.createElement('td');
                const headerRow = threadListContainer.querySelector('thead th, tbody:first-of-type tr:first-of-type td');
                const colCount = headerRow ? headerRow.parentElement.children.length : 5;
                sepTd.colSpan = colCount;
                sepTd.style.cssText = 'text-align:center; padding:8px 0; font-size:12px; color:#888; background:#f0f0f0; border-top:2px solid #e67e22; border-bottom:2px solid #e67e22;';
                sepTd.innerText = '── ' + sepLabel + ' ──';
                sepTr.appendChild(sepTd);
                sepTbody.appendChild(sepTr);
                threadListContainer.appendChild(sepTbody);

                // 更新上一页为当前页，供下一轮使用
                prevPageNum = pageNum;

                if (skippedHidden > 0) {
                    console.log(sepLabel + ' 跳过已隐藏帖子: ' + skippedHidden + ' 条');
                }

                const nextBtn = doc.querySelector('a.nxt');
                nextUrl = nextBtn ? nextBtn.href : null;
            } catch (e) {
                console.error('加载第' + (i + 1) + '页失败', e);
                showToast('加载第 ' + (i + 1) + ' 页失败', 'error');
                break;
            }
        }

        STATE.isLoadingNextPage = false;

        // 底部汇总分隔线
        if (pagesLoaded > 0) {
            const nextPageAfter = extractPageNum(nextUrl);
            let footerLabel;
            if (firstPageNum !== null && lastPageNum !== null) {
                if (firstPageNum === lastPageNum) {
                    footerLabel = '以上第 ' + firstPageNum + ' 页为本次加载内容';
                } else {
                    footerLabel = '以上第 ' + firstPageNum + ' - ' + lastPageNum + ' 页为本次加载内容';
                }
            } else {
                footerLabel = '以上 ' + pagesLoaded + ' 页为本次加载内容';
            }
            if (nextPageAfter !== null) {
                footerLabel += '，下一页是第 ' + nextPageAfter + ' 页';
            } else if (nextUrl) {
                footerLabel += '，还有更多页面';
            } else {
                footerLabel += '，已到最后一页';
            }

            const footerTbody = document.createElement('tbody');
            footerTbody.className = 'custom-page-separator custom-page-footer';
            const footerTr = document.createElement('tr');
            const footerTd = document.createElement('td');
            const headerRow = threadListContainer.querySelector('thead th, tbody:first-of-type tr:first-of-type td');
            const colCount = headerRow ? headerRow.parentElement.children.length : 5;
            footerTd.colSpan = colCount;
            footerTd.style.cssText = 'text-align:center; padding:10px 0; font-size:13px; font-weight:bold; color:#e67e22; background:#fff8f0; border-top:3px double #e67e22; border-bottom:3px double #e67e22;';
            footerTd.innerText = '══ ' + footerLabel + ' ══';
            footerTr.appendChild(footerTd);
            footerTbody.appendChild(footerTr);
            threadListContainer.appendChild(footerTbody);
        }

        // 重新应用列宽修复（批量加载后确保 colgroup 正确）
        fixTableColumnWidths();

        if (totalLoaded > 0) {
            // 有可见帖子加载
            STATE.nextPageUrl = nextUrl;
            const skipMsg = totalSkipped > 0 ? '，跳过 ' + totalSkipped + ' 条已隐藏' : '';
            showToast('✅ ' + pagesLoaded + ' 页加载完毕，共 ' + totalLoaded + ' 条帖子' + skipMsg, 'success');
            updateBtnProgress('📄 一次性加载' + STATE.bulkLoadPageCount + '页（自动提取）');

            // 延迟等 DOM 处理完毕，自动全选并提取
            setTimeout(async () => {
                document.querySelectorAll('tbody[id^="normalthread_"]:not(.custom-hidden) .custom-thread-checkbox').forEach(cb => {
                    cb.checked = true;
                });
                const checkedCbs = document.querySelectorAll('.custom-thread-checkbox:checked');
                if (checkedCbs.length > 0) {
                    btnExtract.click();
                    let waitCount = 0;
                    while (btnExtract.disabled && waitCount < 240) {
                        await new Promise(r => setTimeout(r, 500));
                        waitCount++;
                    }
                    showToast('✅ 提取完成', 'success');
                }
            }, 600);
        } else if (pagesLoaded > 0) {
            // 全部被隐藏，但仍尝试提取当前页可见帖子（兜底）
            showToast(totalSkipped > 0 ? '没有新帖子（全部 ' + totalSkipped + ' 条已隐藏）' : '没有加载到新帖子', 'info');
            updateBtnProgress('📄 一次性加载' + STATE.bulkLoadPageCount + '页（自动提取）');

            setTimeout(() => {
                const visibleCbs = document.querySelectorAll('tbody[id^="normalthread_"]:not(.custom-hidden) .custom-thread-checkbox');
                if (visibleCbs.length > 0) {
                    visibleCbs.forEach(cb => { cb.checked = true; });
                    btnExtract.click();
                }
            }, 600);
        } else {
            showToast('没有更多页面了', 'error');
        }

        return totalLoaded;
    };

    // ================= 宽屏设置 =================
    const applyResetWidth = () => {
        if (STATE.resetWidth) {
            const px = STATE.resetWidthPx || 1500;
            // 尝试多种 Discuz! 常见容器选择器
            const selectors = ['.wp', '#nv', '#ct', '.ct2', '#wrap', '.wrap', '.container', '#append_parent'];
            selectors.forEach(sel => {
                const el = document.querySelector(sel);
                if (el) el.style.width = px + 'px';
            });
            // 同时注入全局 CSS（兜底，强制覆盖）
            const styleId = 'custom-reset-width-style';
            let styleEl = document.getElementById(styleId);
            if (!styleEl) {
                styleEl = document.createElement('style');
                styleEl.id = styleId;
                document.head.appendChild(styleEl);
            }
            styleEl.textContent = `.wp,#nv,#ct,.ct2,#wrap,.wrap,.container{width:${px}px !important;margin:0 auto !important;}`;
        } else {
            // 移除 CSS
            const styleEl = document.getElementById('custom-reset-width-style');
            if (styleEl) styleEl.remove();
            // 清除 inline style
            const selectors = ['.wp', '#nv', '#ct', '.ct2', '#wrap', '.wrap', '.container', '#append_parent'];
            selectors.forEach(sel => {
                const el = document.querySelector(sel);
                if (el) el.style.width = '';
            });
        }
    };
    applyResetWidth();

    // ================= UI 控制面板 =================
    const panel = document.createElement('div');
    panel.style.cssText = 'position: fixed; bottom: 50px; right: 50px; z-index: 99999; display: flex; flex-direction: column; gap: 10px; align-items: flex-end;';

    // 面板位置应用函数
    const applyPanelPosition = (pos) => {
        // 重置之前可能的 transform
        panel.style.transform = '';
        switch (pos) {
            case 'center':
                panel.style.bottom = 'auto'; panel.style.right = 'auto';
                panel.style.top = '50%'; panel.style.left = '50%';
                panel.style.transform = 'translate(-50%, -50%)';
                panel.style.alignItems = 'center';
                break;
            case 'top-left':
                panel.style.bottom = 'auto'; panel.style.right = 'auto';
                panel.style.top = '50px'; panel.style.left = '50px';
                panel.style.alignItems = 'flex-start';
                break;
            case 'bottom-right':
            default:
                panel.style.top = 'auto'; panel.style.left = 'auto'; panel.style.transform = '';
                panel.style.bottom = '50px'; panel.style.right = '50px';
                panel.style.alignItems = 'flex-end';
                break;
        }
        STATE.panelPosition = pos;
        saveState('custom_panel_position', pos);
        // updateMinBtnPos 在脚本后面才定义，此处通过 setTimeout 延迟调用
        setTimeout(() => { if (typeof updateMinBtnPos === 'function') updateMinBtnPos(); }, 0);
    };
    // 应用已保存的面板位置
    applyPanelPosition(STATE.panelPosition);

    const settingsPanel = document.createElement('div');
    settingsPanel.style.cssText = 'display: none; flex-direction: column; gap: 10px; background: white; padding: 15px; border: 1px solid #ccc; border-radius: 5px; box-shadow: 0 4px 6px rgba(0,0,0,0.1); width: 280px;';

    const toggleRow = document.createElement('div');
    toggleRow.style.cssText = 'display: flex; align-items: center; justify-content: space-between; padding-bottom: 10px; border-bottom: 1px dashed #ccc;';

    const toggleLabel = document.createElement('span');
    toggleLabel.innerText = '🔄 开启无缝翻页 (自动加载)';
    toggleLabel.style.cssText = 'font-size: 13px; font-weight: bold; color: #333;';

    const toggleSwitch = document.createElement('input');
    toggleSwitch.type = 'checkbox';
    toggleSwitch.checked = STATE.autoLoadNextPage;
    toggleSwitch.style.cssText = 'cursor: pointer; width: 16px; height: 16px;';

    toggleSwitch.onchange = (e) => {
        STATE.autoLoadNextPage = e.target.checked;
        saveState('custom_auto_load', STATE.autoLoadNextPage);
        if (!STATE.autoLoadNextPage) {
            // 关闭时立即清理状态，截停正在进行的加载
            STATE.nextPageUrl = null;
            STATE.isLoadingNextPage = false;
            showToast('🔄 无缝翻页已关闭（立即生效）', 'info');
        } else {
            // 开启时重新获取下一页 URL（可能在浏览过程中页面已变化）
            const nxt = document.querySelector('a.nxt');
            STATE.nextPageUrl = nxt ? nxt.href : null;
            showToast('🔄 无缝翻页已开启，滚动到底部自动加载', 'success');
        }
    };

    toggleRow.appendChild(toggleLabel);
    toggleRow.appendChild(toggleSwitch);
    settingsPanel.appendChild(toggleRow);

    const autoExtractRow = document.createElement('div');
    autoExtractRow.style.cssText = 'display: flex; align-items: center; justify-content: space-between; padding-bottom: 10px; border-bottom: 1px dashed #ccc;';

    const autoExtractLabel = document.createElement('span');
    autoExtractLabel.innerText = '🚀 启动时自动全选并提取';
    autoExtractLabel.style.cssText = 'font-size: 13px; font-weight: bold; color: #333;';

    const autoExtractSwitch = document.createElement('input');
    autoExtractSwitch.type = 'checkbox';
    autoExtractSwitch.checked = STATE.autoExtractOnLoad;
    autoExtractSwitch.style.cssText = 'cursor: pointer; width: 16px; height: 16px;';

    autoExtractSwitch.onchange = (e) => {
        STATE.autoExtractOnLoad = e.target.checked;
        saveState('custom_auto_extract', STATE.autoExtractOnLoad);
    };

    autoExtractRow.appendChild(autoExtractLabel);
    autoExtractRow.appendChild(autoExtractSwitch);
    settingsPanel.appendChild(autoExtractRow);

    // 启动时面板默认状态
    const panelStartMinRow = document.createElement('div');
    panelStartMinRow.style.cssText = 'display: flex; align-items: center; justify-content: space-between; padding-bottom: 10px; border-bottom: 1px dashed #ccc;';
    const panelStartMinLabel = document.createElement('span');
    panelStartMinLabel.innerText = '📱 启动时默认折叠面板（显示小球）';
    panelStartMinLabel.style.cssText = 'font-size: 13px; font-weight: bold; color: #333;';
    const panelStartMinSwitch = document.createElement('input');
    panelStartMinSwitch.type = 'checkbox';
    panelStartMinSwitch.checked = STATE.panelStartMinimized;
    panelStartMinSwitch.style.cssText = 'cursor: pointer; width: 16px; height: 16px;';
    panelStartMinSwitch.onchange = (e) => {
        STATE.panelStartMinimized = e.target.checked;
        saveState('custom_panel_start_minimized', STATE.panelStartMinimized);
    };
    panelStartMinRow.appendChild(panelStartMinLabel);
    panelStartMinRow.appendChild(panelStartMinSwitch);
    settingsPanel.appendChild(panelStartMinRow);

    // 面板位置设置
    const panelPosRow = document.createElement('div');
    panelPosRow.style.cssText = 'display: flex; align-items: center; justify-content: space-between; padding-bottom: 10px; border-bottom: 1px dashed #ccc;';
    const panelPosLabel = document.createElement('span');
    panelPosLabel.innerText = '📍 控制台面板位置';
    panelPosLabel.style.cssText = 'font-size: 13px; font-weight: bold; color: #333;';
    const panelPosSelect = document.createElement('select');
    panelPosSelect.style.cssText = 'cursor: pointer; font-size: 12px; padding: 2px;';
    [
        { value: 'bottom-right', label: '右下角' },
        { value: 'center', label: '居中显示' },
        { value: 'top-left', label: '左上角' }
    ].forEach(opt => {
        const o = document.createElement('option');
        o.value = opt.value; o.innerText = opt.label;
        if (opt.value === STATE.panelPosition) o.selected = true;
        panelPosSelect.appendChild(o);
    });
    panelPosSelect.onchange = (e) => {
        applyPanelPosition(e.target.value);
        showToast('📍 面板位置已切换为：' + panelPosSelect.selectedOptions[0].innerText, 'info');
    };
    panelPosRow.appendChild(panelPosLabel);
    panelPosRow.appendChild(panelPosSelect);
    settingsPanel.appendChild(panelPosRow);

    // 控制台（Dashboard）位置设置
    const dbPosRow = document.createElement('div');
    dbPosRow.style.cssText = 'display: flex; align-items: center; justify-content: space-between; padding-bottom: 10px; border-bottom: 1px dashed #ccc;';
    const dbPosLabel = document.createElement('span');
    dbPosLabel.innerText = '🖥️ 控制台窗口位置';
    dbPosLabel.style.cssText = 'font-size: 13px; font-weight: bold; color: #333;';
    const dbPosSelect = document.createElement('select');
    dbPosSelect.style.cssText = 'cursor: pointer; font-size: 12px; padding: 2px;';
    [
        { value: 'center', label: '居中显示' },
        { value: 'bottom-right', label: '右下角' },
        { value: 'top-left', label: '左上角' }
    ].forEach(opt => {
        const o = document.createElement('option');
        o.value = opt.value; o.innerText = opt.label;
        if (opt.value === STATE.dashboardPosition) o.selected = true;
        dbPosSelect.appendChild(o);
    });
    dbPosSelect.onchange = (e) => {
        STATE.dashboardPosition = e.target.value;
        saveState('custom_dashboard_position', e.target.value);
        // 清除旧的拖拽坐标，让预设位置生效
        STATE.dashboardX = null; STATE.dashboardY = null;
        saveState('custom_dashboard_x', null); saveState('custom_dashboard_y', null);
        // 如果控制台正在显示，关闭后下次打开即用新位置
        if (_dashboardDB && _dashboardDB.style.display === 'flex') {
            _dashboardDB.style.display = 'none';
            _dashboardDB.remove();
            _dashboardDB = null;
            _dashboardPanes = {};
        }
        showToast('🖥️ 控制台位置已切换为：' + dbPosSelect.selectedOptions[0].innerText + '（下次打开生效）', 'info');
    };
    dbPosRow.appendChild(dbPosLabel);
    dbPosRow.appendChild(dbPosSelect);
    settingsPanel.appendChild(dbPosRow);

    // 图片数量设置
    const imgCountRow = document.createElement('div');
    imgCountRow.style.cssText = 'display: flex; align-items: center; justify-content: space-between; padding-bottom: 10px; border-bottom: 1px dashed #ccc;';
    const imgCountLabel = document.createElement('span');
    imgCountLabel.innerText = '🖼️ 提取图片数量';
    imgCountLabel.style.cssText = 'font-size: 13px; font-weight: bold; color: #333;';
    const imgCountSelect = document.createElement('select');
    imgCountSelect.style.cssText = 'cursor: pointer; font-size: 12px; padding: 2px;';
    for (let i = 1; i <= 10; i++) {
        const opt = document.createElement('option');
        opt.value = i; opt.innerText = i + ' 张';
        if (i === STATE.imageCount) opt.selected = true;
        imgCountSelect.appendChild(opt);
    }
    imgCountSelect.onchange = (e) => {
        STATE.imageCount = parseInt(e.target.value);
        saveState('custom_image_count', STATE.imageCount);
    };
    imgCountRow.appendChild(imgCountLabel);
    imgCountRow.appendChild(imgCountSelect);
    settingsPanel.appendChild(imgCountRow);

    // 图片大小设置
    const imgSizeRow = document.createElement('div');
    imgSizeRow.style.cssText = 'display: flex; align-items: center; justify-content: space-between; padding-bottom: 10px; border-bottom: 1px dashed #ccc;';
    const imgSizeLabel = document.createElement('span');
    imgSizeLabel.innerText = '📐 图片显示高度';
    imgSizeLabel.style.cssText = 'font-size: 13px; font-weight: bold; color: #333;';
    const imgSizeSelect = document.createElement('select');
    imgSizeSelect.style.cssText = 'cursor: pointer; font-size: 12px; padding: 2px;';
    const sizeOptions = [
        { val: '80px', label: '小 (80px)' },
        { val: '120px', label: '中 (120px)' },
        { val: '200px', label: '大 (200px)' },
        { val: '300px', label: '超大 (300px)' },
        { val: '500px', label: '特大 (500px)' },
        { val: '700px', label: '巨大 (700px)' },
        { val: '1000px', label: '原图级 (1000px)' }
    ];
    sizeOptions.forEach(opt => {
        const o = document.createElement('option');
        o.value = opt.val; o.innerText = opt.label;
        if (opt.val === STATE.imageSize) o.selected = true;
        imgSizeSelect.appendChild(o);
    });
    imgSizeSelect.onchange = (e) => {
        STATE.imageSize = e.target.value;
        saveState('custom_image_size', STATE.imageSize);
    };
    imgSizeRow.appendChild(imgSizeLabel);
    imgSizeRow.appendChild(imgSizeSelect);
    settingsPanel.appendChild(imgSizeRow);

    // 图片展示方式
    const imgDisplayModeRow = document.createElement('div');
    imgDisplayModeRow.style.cssText = 'display: flex; align-items: center; justify-content: space-between; padding-bottom: 10px; border-bottom: 1px dashed #ccc;';
    const imgDisplayModeLabel = document.createElement('span');
    imgDisplayModeLabel.innerText = '🖼️ 图片展示方式';
    imgDisplayModeLabel.style.cssText = 'font-size: 13px; font-weight: bold; color: #333;';
    const imgDisplayModeSelect = document.createElement('select');
    imgDisplayModeSelect.style.cssText = 'cursor: pointer; font-size: 12px; padding: 2px;';
    [
        { value: 'stack', label: '纵向排列' },
        { value: 'scroll', label: '横向滚动' }
    ].forEach(opt => {
        const o = document.createElement('option');
        o.value = opt.value; o.innerText = opt.label;
        if (opt.value === STATE.imageDisplayMode) o.selected = true;
        imgDisplayModeSelect.appendChild(o);
    });
    imgDisplayModeSelect.onchange = (e) => {
        STATE.imageDisplayMode = e.target.value;
        saveState('custom_image_display_mode', STATE.imageDisplayMode);
        showToast('🖼️ 图片展示方式已切换，重新提取后生效', 'info');
    };
    imgDisplayModeRow.appendChild(imgDisplayModeLabel);
    imgDisplayModeRow.appendChild(imgDisplayModeSelect);
    settingsPanel.appendChild(imgDisplayModeRow);

    // 列表页多列布局（总开关）
    const listGridSwitchRow = document.createElement('div');
    listGridSwitchRow.style.cssText = 'display: flex; align-items: center; justify-content: space-between; padding-bottom: 10px; border-bottom: 1px dashed #ccc;';
    const listGridSwitchLabel = document.createElement('span');
    listGridSwitchLabel.innerText = '🗂️ 列表多列显示';
    listGridSwitchLabel.style.cssText = 'font-size: 13px; font-weight: bold; color: #333;';
    const listGridSwitch = document.createElement('input');
    listGridSwitch.type = 'checkbox';
    listGridSwitch.checked = !!STATE.listMultiColumn;
    listGridSwitch.style.cssText = 'cursor: pointer; width: 16px; height: 16px;';
    listGridSwitch.onchange = (e) => {
        STATE.listMultiColumn = e.target.checked;
        saveState('custom_list_multi_column', STATE.listMultiColumn);
        applyListColumns();
        listColsSelect.disabled = !STATE.listMultiColumn;
        listColsSelect.style.opacity = STATE.listMultiColumn ? '1' : '0.45';
        showToast(STATE.listMultiColumn ? `🗂️ 已开启多列布局（${STATE.listColumns} 列）` : '🗂️ 已关闭多列，恢复原始表格', 'info');
    };
    listGridSwitchRow.appendChild(listGridSwitchLabel);
    listGridSwitchRow.appendChild(listGridSwitch);
    settingsPanel.appendChild(listGridSwitchRow);

    // 列表页多列布局（列数）
    const listColsRow = document.createElement('div');
    listColsRow.style.cssText = 'display: flex; align-items: center; justify-content: space-between; padding-bottom: 10px; border-bottom: 1px dashed #ccc;';
    const listColsLabel = document.createElement('span');
    listColsLabel.innerText = '🗂️ 列表显示列数';
    listColsLabel.style.cssText = 'font-size: 13px; font-weight: bold; color: #333;';
    const listColsSelect = document.createElement('select');
    listColsSelect.style.cssText = 'cursor: pointer; font-size: 12px; padding: 2px;';
    listColsSelect.disabled = !STATE.listMultiColumn;
    if (!STATE.listMultiColumn) listColsSelect.style.opacity = '0.45';
    [
        { value: 2, label: '2 列' },
        { value: 3, label: '3 列' },
        { value: 4, label: '4 列' },
        { value: 5, label: '5 列' }
    ].forEach(opt => {
        const o = document.createElement('option');
        o.value = opt.value; o.innerText = opt.label;
        if (Number(STATE.listColumns) === opt.value) o.selected = true;
        listColsSelect.appendChild(o);
    });
    listColsSelect.onchange = (e) => {
        STATE.listColumns = Math.max(2, Math.min(5, parseInt(e.target.value, 10) || 3));
        saveState('custom_list_columns', STATE.listColumns);
        applyListColumns();
        showToast(`🗂️ 列表已切换为 ${STATE.listColumns} 列`, 'info');
    };
    listColsRow.appendChild(listColsLabel);
    listColsRow.appendChild(listColsSelect);
    settingsPanel.appendChild(listColsRow);

    // 标题吸顶开关（多列布局下，长卡片滚动时标题常驻顶部；卡顿可关掉）
    const stickyHeadRow = document.createElement('div');
    stickyHeadRow.style.cssText = 'display: flex; align-items: center; justify-content: space-between; padding-bottom: 10px; border-bottom: 1px dashed #ccc;';
    const stickyHeadLabel = document.createElement('span');
    stickyHeadLabel.innerText = '📌 标题吸顶（多列布局）';
    stickyHeadLabel.title = '关闭后不再为每张卡片做 sticky 定位，滚动更省性能，但标题不会固定在顶部';
    stickyHeadLabel.style.cssText = 'font-size: 13px; font-weight: bold; color: #333;';
    const stickyHeadSwitch = document.createElement('input');
    stickyHeadSwitch.type = 'checkbox';
    stickyHeadSwitch.checked = !!STATE.stickyHeadEnabled;
    stickyHeadSwitch.style.cssText = 'cursor: pointer; width: 16px; height: 16px;';
    stickyHeadSwitch.onchange = (e) => {
        STATE.stickyHeadEnabled = e.target.checked;
        saveState('custom_sticky_head', STATE.stickyHeadEnabled);
        applyListColumns();
        showToast(STATE.stickyHeadEnabled ? '📌 标题吸顶已开启' : '📌 标题吸顶已关闭（滚动更省性能）', 'info');
    };
    stickyHeadRow.appendChild(stickyHeadLabel);
    stickyHeadRow.appendChild(stickyHeadSwitch);
    settingsPanel.appendChild(stickyHeadRow);

    // 屏幕外卡片跳过渲染（content-visibility）开关：卡死排查用
    // 有几次「页面无响应」卡在浏览器排版上，需要能一键关掉它做对比
    const cvRow = document.createElement('div');
    cvRow.style.cssText = 'display: flex; align-items: center; justify-content: space-between; padding-bottom: 10px; border-bottom: 1px dashed #ccc;';
    const cvLabel = document.createElement('span');
    cvLabel.innerText = '⚡ 屏幕外卡片跳过渲染';
    cvLabel.title = 'content-visibility: auto。开启后滚动/初始化更快；如果出现「页面无响应」可以关掉它做对比';
    cvLabel.style.cssText = 'font-size: 13px; font-weight: bold; color: #333;';
    const cvSwitch = document.createElement('input');
    cvSwitch.type = 'checkbox';
    cvSwitch.checked = STATE.cvOptimize !== false;
    cvSwitch.style.cssText = 'cursor: pointer; width: 16px; height: 16px;';
    cvSwitch.onchange = (e) => {
        STATE.cvOptimize = e.target.checked;
        saveState('custom_cv_optimize', STATE.cvOptimize);
        applyListColumns();
        showToast(STATE.cvOptimize ? '⚡ 已开启屏幕外跳过渲染' : '⚡ 已关闭（每张卡片都会完整排版）', 'info');
    };
    cvRow.appendChild(cvLabel);
    cvRow.appendChild(cvSwitch);
    settingsPanel.appendChild(cvRow);

    // 标题下方显示可复制的纯文本
    const titleCopyRow = document.createElement('div');
    titleCopyRow.style.cssText = 'display: flex; align-items: center; justify-content: space-between; padding-bottom: 10px; border-bottom: 1px dashed #ccc;';
    const titleCopyLabel = document.createElement('span');
    titleCopyLabel.innerText = '📄 标题下方显示可复制文本';
    titleCopyLabel.style.cssText = 'font-size: 13px; font-weight: bold; color: #333;';
    const titleCopySwitch = document.createElement('input');
    titleCopySwitch.type = 'checkbox';
    titleCopySwitch.checked = !!STATE.titleCopyEnabled;
    titleCopySwitch.style.cssText = 'cursor: pointer; width: 16px; height: 16px;';
    titleCopySwitch.onchange = (e) => {
        STATE.titleCopyEnabled = e.target.checked;
        saveState('custom_title_copy', STATE.titleCopyEnabled);
        applyTitleCopy();
        showToast(STATE.titleCopyEnabled ? '📄 已在标题下方显示可复制文本' : '📄 已移除标题下方的文本', 'info');
    };
    titleCopyRow.appendChild(titleCopyLabel);
    titleCopyRow.appendChild(titleCopySwitch);
    settingsPanel.appendChild(titleCopyRow);

    // 收藏/打开按钮样式
    const btnStyleRow = document.createElement('div');
    btnStyleRow.style.cssText = 'display: flex; align-items: center; justify-content: space-between; padding-bottom: 10px; border-bottom: 1px dashed #ccc;';
    const btnStyleLabel = document.createElement('span');
    btnStyleLabel.innerText = '🔘 帖子操作按钮样式';
    btnStyleLabel.style.cssText = 'font-size: 13px; font-weight: bold; color: #333;';
    const btnStyleSelect = document.createElement('select');
    btnStyleSelect.style.cssText = 'cursor: pointer; font-size: 12px; padding: 2px;';
    [
        { value: 'rect', label: '矩形按钮（默认）' },
        { value: 'circle', label: '圆形大按钮' }
    ].forEach(opt => {
        const o = document.createElement('option');
        o.value = opt.value; o.innerText = opt.label;
        if (opt.value === STATE.buttonStyle) o.selected = true;
        btnStyleSelect.appendChild(o);
    });
    btnStyleSelect.onchange = (e) => {
        STATE.buttonStyle = e.target.value;
        saveState('custom_button_style', STATE.buttonStyle);
        showToast('🔘 按钮样式已切换，重新提取后生效', 'info');
    };
    btnStyleRow.appendChild(btnStyleLabel);
    btnStyleRow.appendChild(btnStyleSelect);
    settingsPanel.appendChild(btnStyleRow);

    // 灯箱关闭按钮比例
    const lbRatioRow = document.createElement('div');
    lbRatioRow.style.cssText = 'display: flex; align-items: center; justify-content: space-between; padding-bottom: 10px; border-bottom: 1px dashed #ccc;';
    const lbRatioLabel = document.createElement('span');
    lbRatioLabel.innerText = '🖼️ 灯箱关闭按钮宽度';
    lbRatioLabel.style.cssText = 'font-size: 13px; font-weight: bold; color: #333;';
    const lbRatioSelect = document.createElement('select');
    lbRatioSelect.style.cssText = 'cursor: pointer; font-size: 12px; padding: 2px;';
    const ratioOptions = [
        { val: 20, label: '20% (关闭窄)' },
        { val: 25, label: '25%' },
        { val: 33, label: '33% (等分)' },
        { val: 40, label: '40%' },
        { val: 50, label: '50% (关闭宽)' }
    ];
    ratioOptions.forEach(opt => {
        const o = document.createElement('option');
        o.value = opt.val; o.innerText = opt.label;
        if (opt.val === STATE.lightboxCenterRatio) o.selected = true;
        lbRatioSelect.appendChild(o);
    });
    lbRatioSelect.onchange = (e) => {
        STATE.lightboxCenterRatio = parseInt(e.target.value);
        saveState('custom_lightbox_center', STATE.lightboxCenterRatio);
    };
    lbRatioRow.appendChild(lbRatioLabel);
    lbRatioRow.appendChild(lbRatioSelect);
    settingsPanel.appendChild(lbRatioRow);

    // 并发加载开关
    const concurrentRow = document.createElement('div');
    concurrentRow.style.cssText = 'display: flex; align-items: center; justify-content: space-between; padding-bottom: 10px; border-bottom: 1px dashed #ccc;';
    const concurrentLabel = document.createElement('span');
    concurrentLabel.innerText = '🔀 并发加载 (更快)';
    concurrentLabel.style.cssText = 'font-size: 13px; font-weight: bold; color: #333;';
    const concurrentSwitch = document.createElement('input');
    concurrentSwitch.type = 'checkbox';
    concurrentSwitch.checked = STATE.concurrentEnabled;
    concurrentSwitch.style.cssText = 'cursor: pointer; width: 16px; height: 16px;';
    concurrentSwitch.onchange = (e) => {
        STATE.concurrentEnabled = e.target.checked;
        saveState('custom_concurrent_enabled', STATE.concurrentEnabled);
        concurrentCountRow.style.display = e.target.checked ? 'flex' : 'none';
        concurrentDelayRow.style.display = e.target.checked ? 'flex' : 'none';
    };
    concurrentRow.appendChild(concurrentLabel);
    concurrentRow.appendChild(concurrentSwitch);
    settingsPanel.appendChild(concurrentRow);

    // 并发数量（仅在启用并发时显示）
    const concurrentCountRow = document.createElement('div');
    concurrentCountRow.style.cssText = `display: ${STATE.concurrentEnabled ? 'flex' : 'none'}; align-items: center; justify-content: space-between; padding-bottom: 10px; border-bottom: 1px dashed #ccc;`;
    const concurrentCountLabel = document.createElement('span');
    concurrentCountLabel.innerText = '📊 同时处理个数';
    concurrentCountLabel.style.cssText = 'font-size: 13px; font-weight: bold; color: #333;';
    const concurrentCountSelect = document.createElement('select');
    concurrentCountSelect.style.cssText = 'cursor: pointer; font-size: 12px; padding: 2px;';
    for (let i = 1; i <= 10; i++) {
        const opt = document.createElement('option');
        opt.value = i; opt.innerText = i + ' 个';
        if (i === STATE.concurrentCount) opt.selected = true;
        concurrentCountSelect.appendChild(opt);
    }
    concurrentCountSelect.onchange = (e) => {
        STATE.concurrentCount = parseInt(e.target.value);
        saveState('custom_concurrent_count', STATE.concurrentCount);
    };
    concurrentCountRow.appendChild(concurrentCountLabel);
    concurrentCountRow.appendChild(concurrentCountSelect);
    settingsPanel.appendChild(concurrentCountRow);

    // 批次间隔（仅在启用并发时显示）
    const concurrentDelayRow = document.createElement('div');
    concurrentDelayRow.style.cssText = `display: ${STATE.concurrentEnabled ? 'flex' : 'none'}; align-items: center; justify-content: space-between; padding-bottom: 10px; border-bottom: 1px dashed #ccc;`;
    const concurrentDelayLabel = document.createElement('span');
    concurrentDelayLabel.innerText = '⏱️ 批次间隔时间';
    concurrentDelayLabel.style.cssText = 'font-size: 13px; font-weight: bold; color: #333;';
    const concurrentDelaySelect = document.createElement('select');
    concurrentDelaySelect.style.cssText = 'cursor: pointer; font-size: 12px; padding: 2px;';
    const delayOptions = [100, 200, 300, 400, 500, 600, 800, 1000, 1500, 2000];
    delayOptions.forEach(d => {
        const opt = document.createElement('option');
        opt.value = d; opt.innerText = d + 'ms';
        if (d === STATE.concurrentDelay) opt.selected = true;
        concurrentDelaySelect.appendChild(opt);
    });
    concurrentDelaySelect.onchange = (e) => {
        STATE.concurrentDelay = parseInt(e.target.value);
        saveState('custom_concurrent_delay', STATE.concurrentDelay);
    };
    concurrentDelayRow.appendChild(concurrentDelayLabel);
    concurrentDelayRow.appendChild(concurrentDelaySelect);
    settingsPanel.appendChild(concurrentDelayRow);

    // 单帖附件读取上限（合集帖可能有几十个种子/TXT，全读会卡死）
    const attachLimitRow = document.createElement('div');
    attachLimitRow.style.cssText = 'display: flex; align-items: center; justify-content: space-between; padding-bottom: 10px; border-bottom: 1px dashed #ccc;';
    const attachLimitLabel = document.createElement('span');
    attachLimitLabel.innerText = '📎 单帖附件读取上限';
    attachLimitLabel.title = '一个帖子里最多读多少个种子/TXT/压缩包。合集帖可能有几十个，全读会打出几百个请求把页面卡住；超出的部分卡片上会给「继续读取」按钮。';
    attachLimitLabel.style.cssText = 'font-size: 13px; font-weight: bold; color: #333; cursor: help;';
    const attachLimitSelect = document.createElement('select');
    attachLimitSelect.style.cssText = 'cursor: pointer; font-size: 12px; padding: 2px;';
    [6, 12, 20, 30, 50, 999].forEach(n => {
        const opt = document.createElement('option');
        opt.value = n;
        opt.innerText = n >= 999 ? '不限（很慢）' : n + ' 个';
        if (n === STATE.attachLimit) opt.selected = true;
        attachLimitSelect.appendChild(opt);
    });
    attachLimitSelect.onchange = (e) => {
        STATE.attachLimit = parseInt(e.target.value, 10) || 12;
        saveState('custom_attach_limit', STATE.attachLimit);
    };
    attachLimitRow.appendChild(attachLimitLabel);
    attachLimitRow.appendChild(attachLimitSelect);
    settingsPanel.appendChild(attachLimitRow);

    // 网络调试日志（默认关：每请求两行 console 在几百请求时会明显拖慢主线程）
    const netDebugRow = document.createElement('div');
    netDebugRow.style.cssText = 'display: flex; align-items: center; justify-content: space-between; padding-bottom: 10px; border-bottom: 1px dashed #ccc;';
    const netDebugLabel = document.createElement('span');
    netDebugLabel.innerText = '🔧 网络调试日志';
    netDebugLabel.title = '在控制台打印每个附件请求（URL / 状态码）。日常关闭，附件多时开它会明显变卡。';
    netDebugLabel.style.cssText = 'font-size: 13px; font-weight: bold; color: #333; cursor: help;';
    const netDebugSwitch = document.createElement('input');
    netDebugSwitch.type = 'checkbox';
    netDebugSwitch.checked = STATE.netDebug;
    netDebugSwitch.style.cssText = 'cursor: pointer; width: 16px; height: 16px;';
    netDebugSwitch.onchange = (e) => {
        STATE.netDebug = e.target.checked;
        saveState('custom_net_debug', e.target.checked);
    };
    netDebugRow.appendChild(netDebugLabel);
    netDebugRow.appendChild(netDebugSwitch);
    settingsPanel.appendChild(netDebugRow);

    // 搜索页显示封面图（默认关：搜索结果是列表性质，图放在窄卡片里又大又占地方）
    const searchImgRow = document.createElement('div');
    searchImgRow.style.cssText = 'display: flex; align-items: center; justify-content: space-between; padding-bottom: 10px; border-bottom: 1px dashed #ccc;';
    const searchImgLabel = document.createElement('span');
    searchImgLabel.innerText = '🖼 搜索页显示图片';
    searchImgLabel.title = '搜索结果里是否显示帖子封面图（默认打开）。关掉后只提取链接，卡片更紧凑。';
    searchImgLabel.style.cssText = 'font-size: 13px; font-weight: bold; color: #333; cursor: help;';
    const searchImgSwitch = document.createElement('input');
    searchImgSwitch.type = 'checkbox';
    searchImgSwitch.checked = STATE.searchShowImage;
    searchImgSwitch.style.cssText = 'cursor: pointer; width: 16px; height: 16px;';
    searchImgSwitch.onchange = (e) => {
        STATE.searchShowImage = e.target.checked;
        saveState('custom_search_show_image', e.target.checked);
    };
    searchImgRow.appendChild(searchImgLabel);
    searchImgRow.appendChild(searchImgSwitch);
    settingsPanel.appendChild(searchImgRow);

    // 115 离线下载相关设置
    const offline115AutoRow = document.createElement('div');
    offline115AutoRow.style.cssText = 'display: flex; align-items: center; justify-content: space-between; padding-bottom: 10px; border-bottom: 1px dashed #ccc;';
    const offline115AutoLabel = document.createElement('span');
    offline115AutoLabel.innerText = '☁️ 启动时展开115面板';
    offline115AutoLabel.style.cssText = 'font-size: 13px; font-weight: bold; color: #333;';
    const offline115AutoSwitch = document.createElement('input');
    offline115AutoSwitch.type = 'checkbox';
    offline115AutoSwitch.checked = STATE.offline115AutoOpen;
    offline115AutoSwitch.style.cssText = 'cursor: pointer; width: 16px; height: 16px;';
    offline115AutoSwitch.onchange = (e) => {
        STATE.offline115AutoOpen = e.target.checked;
        saveState('offline_115_auto_open', e.target.checked);
    };
    offline115AutoRow.appendChild(offline115AutoLabel);
    offline115AutoRow.appendChild(offline115AutoSwitch);
    settingsPanel.appendChild(offline115AutoRow);

    const offline115FavMaxRow = document.createElement('div');
    offline115FavMaxRow.style.cssText = 'display: flex; align-items: center; justify-content: space-between; padding-bottom: 10px; border-bottom: 1px dashed #ccc;';
    const offline115FavMaxLabel = document.createElement('span');
    offline115FavMaxLabel.innerText = '📁 常用目录显示数量';
    offline115FavMaxLabel.style.cssText = 'font-size: 13px; font-weight: bold; color: #333;';
    const offline115FavMaxSelect = document.createElement('select');
    offline115FavMaxSelect.style.cssText = 'cursor: pointer; font-size: 12px; padding: 2px;';
    for (let i = 3; i <= 15; i++) {
        const opt = document.createElement('option');
        opt.value = i; opt.innerText = i + ' 个';
        if (i === STATE.offline115FavMax) opt.selected = true;
        offline115FavMaxSelect.appendChild(opt);
    }
    offline115FavMaxSelect.onchange = (e) => {
        STATE.offline115FavMax = parseInt(e.target.value);
        saveState('offline_115_fav_max', STATE.offline115FavMax);
    };
    offline115FavMaxRow.appendChild(offline115FavMaxLabel);
    offline115FavMaxRow.appendChild(offline115FavMaxSelect);
    settingsPanel.appendChild(offline115FavMaxRow);

    // 115 按标题重命名规则（「删除」与「替换」两种模式并存）
    const renameRulesWrap = document.createElement('div');
    renameRulesWrap.style.cssText = 'padding-bottom: 10px; border-bottom: 1px dashed #ccc;';
    renameRulesWrap.innerHTML = `<div style="font-weight:bold; font-size:13px; margin-bottom:2px;">✏️ 按标题重命名 · 删除指定文字</div>`
        + `<div style="font-size:11px; color:#888; margin-bottom:5px; line-height:1.5;">规则依次作用于帖子标题（不是文件名）。选「删除」即删掉这段文字，选「替换」则换成别的文字。</div>`;
    const renameListDiv = document.createElement('div');
    renameListDiv.style.cssText = 'max-height:120px; overflow-y:auto;';
    renameRulesWrap.appendChild(renameListDiv);

    const renameAddRow = document.createElement('div');
    renameAddRow.style.cssText = 'display: flex; gap: 4px; margin-top: 6px; align-items:center;';
    const renameModeSelect = document.createElement('select');
    renameModeSelect.style.cssText = 'padding:3px 2px; font-size:11px; border:1px solid #ccc; border-radius:3px; cursor:pointer; flex-shrink:0;';
    renameModeSelect.innerHTML = '<option value="del">删除</option><option value="replace">替换</option>';
    const renameFindInput = document.createElement('input');
    renameFindInput.type = 'text'; renameFindInput.placeholder = '要删除的文字';
    renameFindInput.style.cssText = 'flex:1; min-width:0; padding:3px 5px; font-size:11px; border:1px solid #ccc; border-radius:3px;';
    const renameSep = document.createElement('span');
    renameSep.innerText = '→'; renameSep.style.cssText = 'font-size:11px; color:#888; line-height:24px; display:none;';
    const renameReplaceInput = document.createElement('input');
    renameReplaceInput.type = 'text'; renameReplaceInput.placeholder = '替换为';
    renameReplaceInput.style.cssText = 'flex:1; min-width:0; padding:3px 5px; font-size:11px; border:1px solid #ccc; border-radius:3px; display:none;';
    const renameAddBtn = document.createElement('button');
    renameAddBtn.type = 'button'; renameAddBtn.innerText = '+';
    renameAddBtn.style.cssText = 'padding:3px 8px; font-size:11px; cursor:pointer; background:#28a745; color:#fff; border:none; border-radius:3px; flex-shrink:0;';
    renameModeSelect.onchange = () => {
        const isDel = renameModeSelect.value !== 'replace';
        renameFindInput.placeholder = isDel ? '要删除的文字' : '查找字符';
        renameSep.style.display = isDel ? 'none' : 'inline';
        renameReplaceInput.style.display = isDel ? 'none' : 'block';
    };
    renameAddRow.appendChild(renameModeSelect);
    renameAddRow.appendChild(renameFindInput);
    renameAddRow.appendChild(renameSep);
    renameAddRow.appendChild(renameReplaceInput);
    renameAddRow.appendChild(renameAddBtn);
    renameRulesWrap.appendChild(renameAddRow);

    const renderRenameRules = () => {
        renameListDiv.innerHTML = '';
        const rules = STATE.offline115RenameRules;
        if (!rules || rules.length === 0) {
            renameListDiv.innerHTML = '<div style="font-size:11px; color:#999;">暂无规则</div>';
            return;
        }
        rules.forEach((rule, i) => {
            const tag = document.createElement('div');
            tag.style.cssText = 'display:flex; align-items:center; gap:4px; font-size:11px; padding:2px 0;';
            const isDel = !rule.replace;
            const badge = document.createElement('span');
            badge.innerText = isDel ? '删除' : '替换';
            badge.style.cssText = 'flex-shrink:0; padding:0 4px; border-radius:2px; color:#fff; font-size:10px; background:' + (isDel ? '#dc3545' : '#0d6efd') + ';';
            const findSpan = document.createElement('span');
            findSpan.innerText = rule.find || '';
            findSpan.style.cssText = 'color:#007bff; word-break:break-all;';
            tag.appendChild(badge);
            tag.appendChild(findSpan);
            if (!isDel) {
                const arrow = document.createElement('span');
                arrow.innerText = '→'; arrow.style.cssText = 'color:#888; flex-shrink:0;';
                const repSpan = document.createElement('span');
                repSpan.innerText = rule.replace;
                repSpan.style.cssText = 'color:#28a745; word-break:break-all;';
                tag.appendChild(arrow);
                tag.appendChild(repSpan);
            }
            const delBtn = document.createElement('span');
            delBtn.innerText = '×';
            delBtn.style.cssText = 'color:#dc3545; cursor:pointer; font-weight:bold; margin-left:auto; flex-shrink:0;';
            delBtn.onclick = () => {
                STATE.offline115RenameRules.splice(i, 1);
                saveState('offline_115_rename_rules', STATE.offline115RenameRules);
                renderRenameRules();
            };
            tag.appendChild(delBtn);
            renameListDiv.appendChild(tag);
        });
    };
    renameAddBtn.onclick = () => {
        const mode = renameModeSelect.value === 'replace' ? 'replace' : 'del';
        const find = renameFindInput.value.trim();
        const replace = mode === 'del' ? '' : renameReplaceInput.value.trim();
        if (!find) return;
        STATE.offline115RenameRules.push({ find, replace, mode });
        saveState('offline_115_rename_rules', STATE.offline115RenameRules);
        renameFindInput.value = ''; renameReplaceInput.value = '';
        renderRenameRules();
    };
    renderRenameRules();
    settingsPanel.appendChild(renameRulesWrap);

    // 一键快速回复固定文本
    const quickReplyRow = document.createElement('div');
    quickReplyRow.style.cssText = 'padding-bottom: 10px; border-bottom: 1px dashed #ccc;';
    quickReplyRow.innerHTML = `<div style="font-weight:bold; font-size:13px; margin-bottom:5px;">💬 一键回复固定文本</div>`;
    const quickReplyInput = document.createElement('input');
    quickReplyInput.type = 'text';
    quickReplyInput.value = STATE.quickReplyText;
    quickReplyInput.style.cssText = 'width:100%; padding:4px 6px; font-size:12px; border:1px solid #ccc; border-radius:3px; box-sizing:border-box;';
    quickReplyInput.placeholder = '点击按钮后自动发送的回复内容';
    quickReplyInput.addEventListener('input', () => {
        STATE.quickReplyText = quickReplyInput.value;
        saveState('custom_quick_reply_text', quickReplyInput.value);
    });
    quickReplyRow.appendChild(quickReplyInput);
    settingsPanel.appendChild(quickReplyRow);

    // 宽屏设置
    const resetWidthRow = document.createElement('div');
    resetWidthRow.style.cssText = 'display: flex; align-items: center; gap: 6px; padding-bottom: 10px; border-bottom: 1px dashed #ccc; flex-wrap: wrap;';
    const resetWidthLabel = document.createElement('span');
    resetWidthLabel.innerText = '🖥️ 宽屏宽度';
    resetWidthLabel.style.cssText = 'font-size: 13px; font-weight: bold; color: #333;';
    const resetWidthSwitch = document.createElement('input');
    resetWidthSwitch.type = 'checkbox';
    resetWidthSwitch.checked = STATE.resetWidth;
    resetWidthSwitch.style.cssText = 'cursor: pointer; width: 16px; height: 16px;';
    const resetWidthInput = document.createElement('input');
    resetWidthInput.type = 'number';
    resetWidthInput.min = 500; resetWidthInput.max = 5000;
    resetWidthInput.value = STATE.resetWidthPx;
    resetWidthInput.style.cssText = 'width:70px; padding:2px 4px; font-size:12px; border:1px solid #ccc; border-radius:3px;';
    const resetWidthUnit = document.createElement('span');
    resetWidthUnit.innerText = 'px';
    resetWidthUnit.style.cssText = 'font-size:12px; color:#555;';
    resetWidthSwitch.onchange = (e) => {
        STATE.resetWidth = e.target.checked;
        saveState('custom_reset_width', STATE.resetWidth);
        applyResetWidth();
    };
    resetWidthInput.addEventListener('input', () => {
        const v = parseInt(resetWidthInput.value) || 1500;
        STATE.resetWidthPx = Math.max(500, Math.min(5000, v));
        saveState('custom_reset_width_px', STATE.resetWidthPx);
        applyResetWidth();
    });
    resetWidthRow.appendChild(resetWidthLabel);
    resetWidthRow.appendChild(resetWidthSwitch);
    resetWidthRow.appendChild(resetWidthInput);
    resetWidthRow.appendChild(resetWidthUnit);
    settingsPanel.appendChild(resetWidthRow);

    // 一次性加载页数设置
    const bulkLoadRow = document.createElement('div');
    bulkLoadRow.style.cssText = 'display: flex; align-items: center; justify-content: space-between; padding-bottom: 10px; border-bottom: 1px dashed #ccc;';
    const bulkLoadLabel = document.createElement('span');
    bulkLoadLabel.innerText = '📄 一次性加载页数';
    bulkLoadLabel.style.cssText = 'font-size: 13px; font-weight: bold; color: #333;';
    const bulkLoadSelect = document.createElement('select');
    bulkLoadSelect.style.cssText = 'cursor: pointer; font-size: 12px; padding: 2px;';
    [1, 2, 3, 4, 5].forEach(n => {
        const opt = document.createElement('option');
        opt.value = n; opt.innerText = n + ' 页';
        if (n === STATE.bulkLoadPageCount) opt.selected = true;
        bulkLoadSelect.appendChild(opt);
    });
    bulkLoadSelect.onchange = (e) => {
        STATE.bulkLoadPageCount = parseInt(e.target.value);
        saveState('custom_bulk_load_count', STATE.bulkLoadPageCount);
        // 更新按钮文字
        if (btnBulkLoad) {
            btnBulkLoad.innerText = '📄 一次性加载' + STATE.bulkLoadPageCount + '页（自动提取）';
        }
    };
    bulkLoadRow.appendChild(bulkLoadLabel);
    bulkLoadRow.appendChild(bulkLoadSelect);
    settingsPanel.appendChild(bulkLoadRow);

    // 页面加载时自动执行多页加载开关
    const autoBulkLoadRow = document.createElement('div');
    autoBulkLoadRow.style.cssText = 'display: flex; align-items: center; justify-content: space-between; padding-bottom: 10px; border-bottom: 1px dashed #ccc;';
    const autoBulkLoadLabel = document.createElement('span');
    autoBulkLoadLabel.innerText = '⚡ 页面加载时自动执行多页加载';
    autoBulkLoadLabel.style.cssText = 'font-size: 13px; font-weight: bold; color: #333;';
    const autoBulkLoadSwitch = document.createElement('input');
    autoBulkLoadSwitch.type = 'checkbox';
    autoBulkLoadSwitch.checked = STATE.autoBulkLoadOnPageLoad;
    autoBulkLoadSwitch.style.cssText = 'cursor: pointer; width: 16px; height: 16px;';
    autoBulkLoadSwitch.onchange = (e) => {
        STATE.autoBulkLoadOnPageLoad = e.target.checked;
        saveState('custom_auto_bulk_load', STATE.autoBulkLoadOnPageLoad);
        showToast(e.target.checked ? '⚡ 页面加载时将自动执行多页加载' : '⚡ 已关闭自动多页加载', 'info');
    };
    autoBulkLoadRow.appendChild(autoBulkLoadLabel);
    autoBulkLoadRow.appendChild(autoBulkLoadSwitch);
    settingsPanel.appendChild(autoBulkLoadRow);

    // 隐藏帖子保留天数
    const hideTidsDaysRow = document.createElement('div');
    hideTidsDaysRow.style.cssText = 'display: flex; align-items: center; justify-content: space-between; padding-bottom: 10px; border-bottom: 1px dashed #ccc;';
    const hideTidsDaysLabel = document.createElement('span');
    hideTidsDaysLabel.innerText = '📅 隐藏记录保留天数';
    hideTidsDaysLabel.style.cssText = 'font-size: 13px; font-weight: bold; color: #333;';
    const hideTidsDaysSelect = document.createElement('select');
    hideTidsDaysSelect.style.cssText = 'cursor: pointer; font-size: 12px; padding: 2px;';
    [7, 14, 30, 60, 90, 180, 365, 0].forEach(n => {
        const opt = document.createElement('option');
        opt.value = n; opt.innerText = n === 0 ? '永久保留' : n + ' 天';
        if (n === STATE.hiddenTidsMaxDays) opt.selected = true;
        hideTidsDaysSelect.appendChild(opt);
    });
    hideTidsDaysSelect.onchange = (e) => {
        STATE.hiddenTidsMaxDays = parseInt(e.target.value);
        saveState('custom_hidden_tids_max_days', STATE.hiddenTidsMaxDays);
        if (STATE.hiddenTidsMaxDays === 0) return; // 永久保留不清除
        const maxAge = STATE.hiddenTidsMaxDays * 86400000;
        const now = Date.now();
        STATE.hiddenTids = STATE.hiddenTids.filter(entry => {
            if (now - entry[1] > maxAge) {
                HIDDEN_TID_SET.delete('tid=' + entry[0]);
                return false;
            }
            return true;
        });
        saveState('custom_hidden_tids', STATE.hiddenTids);
        reapplyFilters();
        showToast(`✅ 已清理过期记录（当前 ${STATE.hiddenTids.length} 条）`, 'success');
    };
    hideTidsDaysRow.appendChild(hideTidsDaysLabel);
    hideTidsDaysRow.appendChild(hideTidsDaysSelect);
    settingsPanel.appendChild(hideTidsDaysRow);

    // 日志气泡开关
    const logBubbleRow = document.createElement('div');
    logBubbleRow.style.cssText = 'display:flex; align-items:center; justify-content:space-between; padding-bottom:10px; border-bottom:1px dashed #ccc;';
    const logBubbleLabel = document.createElement('span');
    logBubbleLabel.innerText = '📢 日志气泡（console / 面板日志弹到页面）';
    logBubbleLabel.style.cssText = 'font-size:13px; font-weight:bold; color:#333;';
    const logBubbleSwitch = document.createElement('input');
    logBubbleSwitch.type = 'checkbox';
    logBubbleSwitch.checked = !!STATE.logBubble;
    logBubbleSwitch.style.cssText = 'cursor:pointer; width:16px; height:16px;';
    logBubbleSwitch.onchange = (e) => {
        STATE.logBubble = e.target.checked;
        saveState('custom_log_bubble', STATE.logBubble);
        if (!STATE.logBubble) {
            const host = document.getElementById('custom-log-bubbles');
            if (host) host.innerHTML = '';
        }
        showToast(STATE.logBubble ? '📢 已开启日志气泡' : '🔕 已关闭日志气泡', 'info');
    };
    logBubbleRow.appendChild(logBubbleLabel);
    logBubbleRow.appendChild(logBubbleSwitch);
    settingsPanel.appendChild(logBubbleRow);

    // 日志写入桌面文件：优先走本地日志服务（双击桌面「启动日志服务.bat」即可，无需选文件）
    const logFileRow = document.createElement('div');
    logFileRow.style.cssText = 'display:flex; align-items:center; gap:6px; flex-wrap:wrap; padding-bottom:10px; border-bottom:1px dashed #ccc;';
    const logFileLabel = document.createElement('span');
    logFileLabel.style.cssText = 'font-size:13px; font-weight:bold; color:#333; flex:1 1 100%;';
    logFileLabel.innerText = '📝 日志写入桌面 userscript-log.txt';
    const logFileStatusEl = document.createElement('span');
    logFileStatusEl.style.cssText = 'font-size:11px; color:#888; flex:1 1 100%; line-height:1.5;';
    let _logStatusKey = '';
    const refreshLogFileStatus = () => {
        const key = _logSrvOk ? 'srv' : (_logFileHandle ? 'file:' + _logFileHandle.name + '|' + _logFileStatus : 'off');
        // 状态没变就不碰 DOM：innerText 赋值会强制一次排版，这个函数每 3 秒跑一次，面板开着时等于每 3 秒强制重排一回
        if (key === _logStatusKey) return;
        _logStatusKey = key;
        if (_logSrvOk) {
            logFileStatusEl.innerText = '🟢 已连接日志服务（127.0.0.1:9527），日志实时追加到桌面 userscript-log.txt';
            logFileStatusEl.style.color = '#1a7f37';
        } else if (_logFileHandle) {
            logFileStatusEl.innerText = '🟡 使用已选文件：' + _logFileHandle.name + (_logFileStatus ? '（' + _logFileStatus + '）' : '');
            logFileStatusEl.style.color = '#9a6700';
        } else {
            logFileStatusEl.innerText = '🔴 未连接。双击桌面「启动日志服务.bat」，然后点右边「重新连接」';
            logFileStatusEl.style.color = '#c62828';
        }
    };
    const logFileReconnectBtn = document.createElement('button');
    logFileReconnectBtn.type = 'button';
    logFileReconnectBtn.innerText = '重新连接';
    logFileReconnectBtn.style.cssText = 'font-size:11px; padding:3px 8px; cursor:pointer; background:#0d6efd; color:#fff; border:none; border-radius:3px;';
    logFileReconnectBtn.onclick = async () => {
        logFileReconnectBtn.disabled = true;
        logFileReconnectBtn.innerText = '连接中...';
        const ok = await probeLogServer();
        if (ok) {
            logToFile('===== 手动连接日志服务 ' + new Date().toLocaleString() + ' =====');
            showToast('✅ 已连接日志服务', 'success');
        } else {
            showToast('连不上 127.0.0.1:9527，请先双击桌面「启动日志服务.bat」', 'error');
        }
        logFileReconnectBtn.disabled = false;
        logFileReconnectBtn.innerText = '重新连接';
        refreshLogFileStatus();
    };
    const logFilePickBtn = document.createElement('button');
    logFilePickBtn.type = 'button';
    logFilePickBtn.innerText = '选择文件(备选)';
    logFilePickBtn.title = '不想跑日志服务时，可以手动选一个文件持续写入';
    logFilePickBtn.style.cssText = 'font-size:11px; padding:3px 8px; cursor:pointer; background:#6c757d; color:#fff; border:none; border-radius:3px;';
    logFilePickBtn.onclick = async () => {
        try {
            const ok = await pickLogFile();
            if (ok) showToast('✅ 已开始写入所选文件', 'success');
        } catch (e) {
            showToast('选择文件失败：' + (e && e.message ? e.message : e), 'error');
        }
        refreshLogFileStatus();
    };
    const logFileStopBtn = document.createElement('button');
    logFileStopBtn.type = 'button';
    logFileStopBtn.innerText = '断开';
    logFileStopBtn.style.cssText = 'font-size:11px; padding:3px 8px; cursor:pointer; background:#adb5bd; color:#fff; border:none; border-radius:3px;';
    logFileStopBtn.onclick = async () => {
        _logSrvOk = false;
        await stopLogFile();
        refreshLogFileStatus();
    };
    logFileRow.appendChild(logFileLabel);
    logFileRow.appendChild(logFileStatusEl);
    logFileRow.appendChild(logFileReconnectBtn);
    logFileRow.appendChild(logFilePickBtn);
    logFileRow.appendChild(logFileStopBtn);
    settingsPanel.appendChild(logFileRow);
    refreshLogFileStatus();
    // 面板打开时刷新一下状态（服务可能刚启动）
    setInterval(refreshLogFileStatus, 3000);

    // 隐藏记录管理（放在设置面板中，避免误触）
    const hiddenTidsManageWrap = document.createElement('div');
    hiddenTidsManageWrap.style.cssText = 'padding-bottom: 10px; border-bottom: 1px dashed #ccc;';

    const hiddenTidsTitle = document.createElement('div');
    hiddenTidsTitle.style.cssText = 'font-weight:bold; font-size:13px; margin-bottom:6px;';
    hiddenTidsTitle.innerText = `🗑️ 管理隐藏记录（当前 ${STATE.hiddenTids.length} 条）`;
    hiddenTidsManageWrap.appendChild(hiddenTidsTitle);

    const updateHiddenTidsTitle = () => {
        hiddenTidsTitle.innerText = `🗑️ 管理隐藏记录（当前 ${STATE.hiddenTids.length} 条）`;
        try { refreshHiddenSelfCheck(); } catch (e) {}
    };

    // ---- 隐藏状态自检 ----
    // 用户反馈"记完刷新又全出来了"，需要一眼分辨是
    //   ① 存储没写进去（存储 0 条）  ② tid 对不上（本页 100 帖命中 0 条）
    //   ③ 命中但没隐藏（样式/时序问题）
    const hiddenSelfCheck = document.createElement('div');
    hiddenSelfCheck.style.cssText = 'display:flex; align-items:center; gap:6px; margin:0 0 8px; flex-wrap:wrap;';
    const hiddenSelfCheckInfo = document.createElement('span');
    hiddenSelfCheckInfo.style.cssText = 'font-size:11px; color:#666; flex:1 1 100%; line-height:1.6;';
    function refreshHiddenSelfCheck() {
        const tbs = Array.from(document.querySelectorAll('tbody[id^="normalthread_"]'));
        let matched = 0, hidden = 0;
        tbs.forEach(tb => {
            const link = findTitleLink(tb);
            const tid = link ? tidFromHref(link.href) : '';
            if (tid && HIDDEN_TID_SET.has('tid=' + tid)) {
                matched++;
                if (tb.classList.contains('custom-hidden')) hidden++;
            }
        });
        hiddenSelfCheckInfo.innerText = `存储 ${STATE.hiddenTids.length} 条 · 本页 ${tbs.length} 帖，`
            + `命中 ${matched} 条，实际隐藏 ${hidden} 条`;
    }
    const btnReapplyHidden = document.createElement('button');
    btnReapplyHidden.type = 'button';
    btnReapplyHidden.innerText = '🔄 重新应用隐藏';
    btnReapplyHidden.style.cssText = 'font-size:11px; padding:3px 8px; cursor:pointer; background:#17a2b8; color:#fff; border:none; border-radius:3px;';
    btnReapplyHidden.onclick = () => {
        reapplyFilters();
        refreshHiddenSelfCheck();
        showToast('已按存储记录重新应用隐藏', 'info');
    };
    hiddenSelfCheck.appendChild(hiddenSelfCheckInfo);
    hiddenSelfCheck.appendChild(btnReapplyHidden);
    hiddenTidsManageWrap.appendChild(hiddenSelfCheck);
    refreshHiddenSelfCheck();

    // 辅助函数：清除指定条件的记录并刷新
    const clearHiddenTidsByFilter = (filterFn, desc) => {
        const before = STATE.hiddenTids.length;
        const removed = [];
        STATE.hiddenTids = STATE.hiddenTids.filter(entry => {
            if (filterFn(entry)) {
                HIDDEN_TID_SET.delete('tid=' + entry[0]);
                removed.push(entry);
                return false;
            }
            return true;
        });
        const after = STATE.hiddenTids.length;
        saveState('custom_hidden_tids', STATE.hiddenTids);
        document.querySelectorAll('tbody[id^="normalthread_"].custom-hidden').forEach(tbody => {
            tbody.classList.remove('custom-hidden');
        });
        reapplyFilters();
        updateHiddenTidsTitle();
        showToast(`✅ 已清除 ${before - after} 条记录（${desc}）`, 'success');
    };

    // 1. 清除 N 天前的记录
    const clearDaysRow = document.createElement('div');
    clearDaysRow.style.cssText = 'display: flex; align-items: center; gap: 4px; margin-bottom: 6px;';
    const clearDaysLabel = document.createElement('span');
    clearDaysLabel.innerText = '清除';
    clearDaysLabel.style.cssText = 'font-size:11px; color:#555; white-space:nowrap;';
    const clearDaysSelect = document.createElement('select');
    clearDaysSelect.style.cssText = 'cursor: pointer; font-size:11px; padding:2px; flex:1;';
    [1, 3, 7, 14, 30, 60, 90, 180, 365].forEach(n => {
        const opt = document.createElement('option');
        opt.value = n;
        const labels = {1:'1 天', 7:'7 天 (一周)', 14:'14 天', 30:'30 天 (一个月)', 60:'60 天', 90:'90 天 (三个月)', 180:'180 天 (半年)', 365:'365 天 (一年)'};
        opt.innerText = labels[n] || n + ' 天';
        if (n === 30) opt.selected = true;
        clearDaysSelect.appendChild(opt);
    });
    const clearDaysLabel2 = document.createElement('span');
    clearDaysLabel2.innerText = '前的记录';
    clearDaysLabel2.style.cssText = 'font-size:11px; color:#555; white-space:nowrap;';
    const clearDaysBtn = document.createElement('button');
    clearDaysBtn.type = 'button';
    clearDaysBtn.innerText = '执行';
    clearDaysBtn.style.cssText = 'padding:2px 10px; font-size:11px; cursor:pointer; background:#dc3545; color:#fff; border:none; border-radius:3px; font-weight:bold; white-space:nowrap;';
    clearDaysBtn.onclick = () => {
        const days = parseInt(clearDaysSelect.value);
        const cutoff = Date.now() - days * 86400000;
        clearHiddenTidsByFilter(entry => entry[1] < cutoff, `${days} 天前`);
    };
    clearDaysRow.appendChild(clearDaysLabel);
    clearDaysRow.appendChild(clearDaysSelect);
    clearDaysRow.appendChild(clearDaysLabel2);
    clearDaysRow.appendChild(clearDaysBtn);
    hiddenTidsManageWrap.appendChild(clearDaysRow);

    // 2. 清除指定日期之前的记录
    const clearDateRow = document.createElement('div');
    clearDateRow.style.cssText = 'display: flex; align-items: center; gap: 4px; margin-bottom: 6px;';
    const clearDateLabel = document.createElement('span');
    clearDateLabel.innerText = '清除';
    clearDateLabel.style.cssText = 'font-size:11px; color:#555; white-space:nowrap;';
    const clearDateInput = document.createElement('input');
    clearDateInput.type = 'date';
    clearDateInput.style.cssText = 'flex:1; padding:2px 4px; font-size:11px; border:1px solid #ccc; border-radius:3px;';
    const clearDateLabel2 = document.createElement('span');
    clearDateLabel2.innerText = '前的记录';
    clearDateLabel2.style.cssText = 'font-size:11px; color:#555; white-space:nowrap;';
    const clearDateBtn = document.createElement('button');
    clearDateBtn.type = 'button';
    clearDateBtn.innerText = '执行';
    clearDateBtn.style.cssText = 'padding:2px 10px; font-size:11px; cursor:pointer; background:#dc3545; color:#fff; border:none; border-radius:3px; font-weight:bold; white-space:nowrap;';
    clearDateBtn.onclick = () => {
        const dateVal = clearDateInput.value;
        if (!dateVal) { showToast('请先选择日期', 'error'); return; }
        const cutoff = new Date(dateVal + 'T00:00:00').getTime();
        clearHiddenTidsByFilter(entry => entry[1] < cutoff, `${dateVal} 之前`);
    };
    clearDateRow.appendChild(clearDateLabel);
    clearDateRow.appendChild(clearDateInput);
    clearDateRow.appendChild(clearDateLabel2);
    clearDateRow.appendChild(clearDateBtn);
    hiddenTidsManageWrap.appendChild(clearDateRow);

    // 3. 清除全部记录（需二次确认）
    const clearAllRow = document.createElement('div');
    clearAllRow.style.cssText = 'display: flex; align-items: center; gap: 4px;';
    const clearAllBtn = document.createElement('button');
    clearAllBtn.type = 'button';
    clearAllBtn.innerText = '⚠️ 清空全部隐藏记录';
    clearAllBtn.style.cssText = 'padding:3px 8px; font-size:11px; cursor:pointer; background:#dc3545; color:#fff; border:1px solid #b02a37; border-radius:3px; font-weight:bold; width:100%;';
    clearAllBtn.onclick = () => {
        if (!confirm(`确定清空全部 ${STATE.hiddenTids.length} 条隐藏记录？此操作不可撤销。\n\n（清除前会自动备份到本地）`)) return;
        if (!confirm(`再次确认：确定清空全部 ${STATE.hiddenTids.length} 条隐藏记录？`)) return;
        // 清除前自动备份
        if (STATE.hiddenTids.length > 0) {
            try {
                const data = {
                    version: 1, exportedAt: new Date().toISOString(),
                    count: STATE.hiddenTids.length, records: STATE.hiddenTids
                };
                const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `hidden-tids-backup-before-clear-${new Date().toISOString().slice(0, 10)}.json`;
                document.body.appendChild(a);
                a.click();
                document.body.removeChild(a);
                URL.revokeObjectURL(url);
            } catch(e) {}
        }
        clearHiddenTidsByFilter(() => true, '全部');
    };
    clearAllRow.appendChild(clearAllBtn);
    hiddenTidsManageWrap.appendChild(clearAllRow);

    // 4. 备份 / 还原隐藏记录
    const backupRestoreRow = document.createElement('div');
    backupRestoreRow.style.cssText = 'display: flex; align-items: center; gap: 4px; margin-top: 6px;';

    const backupBtn = document.createElement('button');
    backupBtn.type = 'button';
    backupBtn.innerText = '💾 备份';
    backupBtn.title = '将隐藏记录导出为 JSON 文件保存到本地';
    backupBtn.style.cssText = 'flex:1; padding:3px 6px; font-size:11px; cursor:pointer; background:#17a2b8; color:#fff; border:none; border-radius:3px; font-weight:bold;';
    backupBtn.onclick = () => {
        if (STATE.hiddenTids.length === 0) { showToast('没有可备份的记录', 'error'); return; }
        const data = {
            version: 1,
            exportedAt: new Date().toISOString(),
            count: STATE.hiddenTids.length,
            records: STATE.hiddenTids
        };
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        const ts = new Date().toISOString().slice(0, 10);
        a.download = `hidden-tids-backup-${ts}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        showToast(`💾 已备份 ${STATE.hiddenTids.length} 条记录`, 'success');
    };
    backupRestoreRow.appendChild(backupBtn);

    const restoreBtn = document.createElement('button');
    restoreBtn.type = 'button';
    restoreBtn.innerText = '📥 还原';
    restoreBtn.title = '从本地 JSON 备份文件还原隐藏记录（会合并到现有记录）';
    restoreBtn.style.cssText = 'flex:1; padding:3px 6px; font-size:11px; cursor:pointer; background:#6f42c1; color:#fff; border:none; border-radius:3px; font-weight:bold;';
    restoreBtn.onclick = () => {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = '.json';
        input.style.display = 'none';
        input.onchange = () => {
            const file = input.files[0];
            if (!file) return;
            const reader = new FileReader();
            reader.onload = (ev) => {
                try {
                    const data = JSON.parse(ev.target.result);
                    if (!data.records || !Array.isArray(data.records)) {
                        showToast('备份文件格式无效', 'error');
                        return;
                    }
                    const count = data.count || data.records.length;
                    if (!confirm(`即将从备份还原 ${count} 条记录（合并到现有 ${STATE.hiddenTids.length} 条），确定继续？`)) return;

                    let added = 0;
                    const now = Date.now();
                    for (const entry of data.records) {
                        const tid = Array.isArray(entry) ? entry[0] : entry;
                        const ts = (Array.isArray(entry) && entry[1]) ? entry[1] : now;
                        const key = 'tid=' + tid;
                        if (!HIDDEN_TID_SET.has(key)) {
                            HIDDEN_TID_SET.add(key);
                            STATE.hiddenTids.push([tid, ts]);
                            added++;
                        }
                    }
                    saveState('custom_hidden_tids', STATE.hiddenTids);
                    updateHiddenTidsTitle();
                    reapplyFilters();
                    showToast(`📥 已还原 ${added} 条记录（跳过 ${count - added} 条重复）`, 'success');
                } catch (err) {
                    showToast(`还原失败: ${err.message}`, 'error');
                }
            };
            reader.readAsText(file);
            input.remove();
        };
        document.body.appendChild(input);
        input.click();
    };
    backupRestoreRow.appendChild(restoreBtn);
    hiddenTidsManageWrap.appendChild(backupRestoreRow);

    settingsPanel.appendChild(hiddenTidsManageWrap);

    // ================= GitHub Gist 云备份设置 =================
    const gistBackupWrap = document.createElement('div');
    gistBackupWrap.style.cssText = 'padding-bottom: 10px; border-bottom: 1px dashed #ccc;';

    const gistTitle = document.createElement('div');
    gistTitle.style.cssText = 'font-weight:bold; font-size:13px; margin-bottom:4px;';
    gistTitle.innerText = '☁️ GitHub Gist 云备份';
    gistBackupWrap.appendChild(gistTitle);

    const gistNote = document.createElement('div');
    gistNote.style.cssText = 'font-size:10px; color:#888; margin-bottom:4px;';
    gistNote.innerText = 'GitHub Token 获取: https://github.com/settings/tokens → Generate new token (classic) → 勾选 gist → 生成后粘贴到上方';
    gistBackupWrap.appendChild(gistNote);

    // Token 输入
    const gistTokenRow = document.createElement('div');
    gistTokenRow.style.cssText = 'display: flex; gap: 4px; margin-bottom: 6px;';
    const gistTokenInput = document.createElement('input');
    gistTokenInput.type = 'password';
    gistTokenInput.value = STATE.gistToken;
    gistTokenInput.placeholder = 'GitHub Personal Access Token';
    gistTokenInput.style.cssText = 'flex:1; padding:3px 5px; font-size:11px; border:1px solid #ccc; border-radius:3px;';
    let _lastSavedToken = STATE.gistToken;
    gistTokenInput.addEventListener('input', () => {
        STATE.gistToken = gistTokenInput.value.trim();
        saveState('custom_gist_token', STATE.gistToken);
    });
    gistTokenInput.addEventListener('blur', () => {
        // Token 变化时清除旧 gist ID，下次备份会创建新 gist
        if (STATE.gistToken && STATE.gistToken !== _lastSavedToken) {
            _lastSavedToken = STATE.gistToken;
            if (STATE.gistId) {
                STATE.gistId = '';
                saveState('custom_gist_id', '');
            }
        }
    });
    gistTokenRow.appendChild(gistTokenInput);
    const gistTestBtn = document.createElement('button');
    gistTestBtn.type = 'button';
    gistTestBtn.innerText = '测试';
    gistTestBtn.style.cssText = 'padding:2px 6px; font-size:10px; cursor:pointer; background:#17a2b8; color:#fff; border:none; border-radius:3px; white-space:nowrap;';
    gistTestBtn.onclick = () => gistTestToken();
    gistTokenRow.appendChild(gistTestBtn);
    gistBackupWrap.appendChild(gistTokenRow);

    // Gist ID 输入（跨设备还原时手动填入）
    const gistIdRow = document.createElement('div');
    gistIdRow.style.cssText = 'display: flex; gap: 4px; margin-bottom: 6px;';
    const gistIdInput = document.createElement('input');
    gistIdInput.type = 'text';
    gistIdInput.value = STATE.gistId;
    gistIdInput.placeholder = 'Gist ID（留空自动创建，跨设备还原时填入）';
    gistIdInput.style.cssText = 'flex:1; padding:3px 5px; font-size:11px; border:1px solid #ccc; border-radius:3px; font-family:monospace;';
    gistIdInput.addEventListener('input', () => {
        STATE.gistId = gistIdInput.value.trim();
        saveState('custom_gist_id', STATE.gistId);
    });
    gistIdRow.appendChild(gistIdInput);
    const gistIdSearchBtn = document.createElement('button');
    gistIdSearchBtn.type = 'button';
    gistIdSearchBtn.innerText = '🔍';
    gistIdSearchBtn.title = '搜索已有备份 Gist（根据 Token 自动查找）';
    gistIdSearchBtn.style.cssText = 'padding:2px 6px; font-size:10px; cursor:pointer; background:#28a745; color:#fff; border:none; border-radius:3px; white-space:nowrap;';
    gistIdSearchBtn.onclick = async () => {
        if (!STATE.gistToken) { showToast('请先设置 Token', 'error'); return; }
        gistIdSearchBtn.disabled = true;
        gistIdSearchBtn.innerText = '⏳';
        try {
            // 尝试查找包含 hidden-tids.json 或 bookmarks.json 的 Gist
            let foundId = await gistFindByFilename('hidden-tids.json');
            if (!foundId) foundId = await gistFindByFilename('bookmarks.json');
            if (foundId) {
                STATE.gistId = foundId;
                saveState('custom_gist_id', foundId);
                gistIdInput.value = foundId;
                showPersistentToast('✅ 找到备份 Gist: ' + foundId.slice(0, 10) + '...\n完整 ID: ' + foundId, 'success');
            } else {
                showPersistentToast('未找到已有备份 Gist，请先在此设备执行一次备份', 'info');
            }
        } catch (e) {
            showPersistentToast('搜索失败: ' + e.message, 'error');
        }
        gistIdSearchBtn.disabled = false;
        gistIdSearchBtn.innerText = '🔍';
    };
    gistIdRow.appendChild(gistIdSearchBtn);
    gistBackupWrap.appendChild(gistIdRow);

    // 自动备份开关
    const gistAutoRow = document.createElement('div');
    gistAutoRow.style.cssText = 'display: flex; align-items: center; justify-content: space-between; margin-bottom: 6px;';
    const gistAutoLabel = document.createElement('span');
    gistAutoLabel.innerText = '新增隐藏时自动备份到 Gist';
    gistAutoLabel.style.cssText = 'font-size: 11px; color: #555;';
    const gistAutoSwitch = document.createElement('input');
    gistAutoSwitch.type = 'checkbox';
    gistAutoSwitch.checked = STATE.gistBackupEnabled;
    gistAutoSwitch.style.cssText = 'cursor: pointer; width: 14px; height: 14px;';
    gistAutoSwitch.onchange = (e) => {
        STATE.gistBackupEnabled = e.target.checked;
        saveState('custom_gist_backup_enabled', STATE.gistBackupEnabled);
    };
    gistAutoRow.appendChild(gistAutoLabel);
    gistAutoRow.appendChild(gistAutoSwitch);
    gistBackupWrap.appendChild(gistAutoRow);

    // 手动备份按钮 - 第一行
    const gistBtnRow1 = document.createElement('div');
    gistBtnRow1.style.cssText = 'display: flex; gap: 4px; margin-bottom: 4px;';
    const gistBackupBtn = document.createElement('button');
    gistBackupBtn.type = 'button';
    gistBackupBtn.innerText = '☁️ 备份记录';
    gistBackupBtn.style.cssText = 'flex:1; padding:3px 6px; font-size:11px; cursor:pointer; background:#fd7e14; color:#fff; border:none; border-radius:3px; font-weight:bold;';
    gistBackupBtn.onclick = () => gistBackup();
    gistBtnRow1.appendChild(gistBackupBtn);

    const gistRestoreBtn = document.createElement('button');
    gistRestoreBtn.type = 'button';
    gistRestoreBtn.innerText = '📥 还原记录';
    gistRestoreBtn.style.cssText = 'flex:1; padding:3px 6px; font-size:11px; cursor:pointer; background:#6f42c1; color:#fff; border:none; border-radius:3px; font-weight:bold;';
    gistRestoreBtn.onclick = () => gistRestore();
    gistBtnRow1.appendChild(gistRestoreBtn);
    gistBackupWrap.appendChild(gistBtnRow1);

    // 第二行 - 设置备份/还原
    const gistBtnRow2 = document.createElement('div');
    gistBtnRow2.style.cssText = 'display: flex; gap: 4px;';
    const gistBackupSettingsBtn = document.createElement('button');
    gistBackupSettingsBtn.type = 'button';
    gistBackupSettingsBtn.innerText = '⚙️ 备份设置';
    gistBackupSettingsBtn.style.cssText = 'flex:1; padding:3px 6px; font-size:11px; cursor:pointer; background:#17a2b8; color:#fff; border:none; border-radius:3px; font-weight:bold;';
    gistBackupSettingsBtn.onclick = () => gistBackupSettings();
    gistBtnRow2.appendChild(gistBackupSettingsBtn);

    const gistRestoreSettingsBtn = document.createElement('button');
    gistRestoreSettingsBtn.type = 'button';
    gistRestoreSettingsBtn.innerText = '📥 还原设置';
    gistRestoreSettingsBtn.style.cssText = 'flex:1; padding:3px 6px; font-size:11px; cursor:pointer; background:#6f42c1; color:#fff; border:none; border-radius:3px; font-weight:bold;';
    gistRestoreSettingsBtn.onclick = () => gistRestoreSettings();
    gistBtnRow2.appendChild(gistRestoreSettingsBtn);
    gistBackupWrap.appendChild(gistBtnRow2);

    settingsPanel.appendChild(gistBackupWrap);

    // 永久隐藏帖子按钮（放在 btnGroup 主面板，不在设置里）

    // TODO: 以下设置项对应的功能暂未启用，隐藏
    renameRulesWrap.style.display = 'none';

    // 日志最大显示行数
    const logMaxRow = document.createElement('div');
    logMaxRow.style.cssText = 'display: flex; align-items: center; justify-content: space-between; padding-bottom: 10px; border-bottom: 1px dashed #ccc;';
    const logMaxLabel = document.createElement('span');
    logMaxLabel.innerText = '📋 115面板日志行数';
    logMaxLabel.style.cssText = 'font-size: 13px; font-weight: bold; color: #333;';
    const logMaxSelect = document.createElement('select');
    logMaxSelect.style.cssText = 'cursor: pointer; font-size: 12px; padding: 2px;';
    [50, 100, 150, 200, 300, 500].forEach(n => {
        const opt = document.createElement('option');
        opt.value = n; opt.innerText = n + ' 行';
        if (n === STATE.offline115LogMaxLines) opt.selected = true;
        logMaxSelect.appendChild(opt);
    });
    logMaxSelect.onchange = (e) => {
        STATE.offline115LogMaxLines = parseInt(e.target.value);
        saveState('offline_115_log_max', STATE.offline115LogMaxLines);
    };
    logMaxRow.appendChild(logMaxLabel);
    logMaxRow.appendChild(logMaxSelect);
    settingsPanel.appendChild(logMaxRow);

    // 滚动小球开关
    const scrollBallToggleRow = document.createElement('div');
    scrollBallToggleRow.style.cssText = 'display: flex; align-items: center; justify-content: space-between; padding-bottom: 10px; border-bottom: 1px dashed #ccc;';
    const scrollBallToggleLabel = document.createElement('span');
    scrollBallToggleLabel.innerText = '🔽 显示滚动小球';
    scrollBallToggleLabel.style.cssText = 'font-size: 13px; font-weight: bold; color: #333;';
    const scrollBallToggleSwitch = document.createElement('input');
    scrollBallToggleSwitch.type = 'checkbox';
    scrollBallToggleSwitch.checked = STATE.scrollBallEnabled;
    scrollBallToggleSwitch.style.cssText = 'cursor: pointer; width: 16px; height: 16px;';
    scrollBallToggleSwitch.onchange = (e) => {
        STATE.scrollBallEnabled = e.target.checked;
        saveState('custom_scroll_ball_enabled', STATE.scrollBallEnabled);
        if (SCROLL_BALL) {
            SCROLL_BALL.style.display = e.target.checked ? 'flex' : 'none';
        }
        showToast(e.target.checked ? '🔽 滚动小球已显示' : '🔽 滚动小球已隐藏', 'info');
    };
    scrollBallToggleRow.appendChild(scrollBallToggleLabel);
    scrollBallToggleRow.appendChild(scrollBallToggleSwitch);
    settingsPanel.appendChild(scrollBallToggleRow);

    // 快捷跳转量设置
    const scrollJumpRow = document.createElement('div');
    scrollJumpRow.style.cssText = 'display: flex; align-items: center; justify-content: space-between; padding-bottom: 10px; border-bottom: 1px dashed #ccc;';
    const scrollJumpLabel = document.createElement('span');
    scrollJumpLabel.innerText = '⬆⬇ 快捷跳转量 / Z/X键';
    scrollJumpLabel.style.cssText = 'font-size: 12px; font-weight: bold; color: #333;';
    const scrollJumpSelect = document.createElement('select');
    scrollJumpSelect.style.cssText = 'cursor: pointer; font-size: 11px; padding: 2px;';
    [
        { value: '2/3', label: '2/3 屏幕' },
        { value: '1', label: '1 个屏幕' },
        { value: '1/2', label: '1/2 屏幕' }
    ].forEach(opt => {
        const o = document.createElement('option');
        o.value = opt.value; o.innerText = opt.label;
        if (opt.value === STATE.scrollJumpAmount) o.selected = true;
        scrollJumpSelect.appendChild(o);
    });
    scrollJumpSelect.onchange = (e) => {
        STATE.scrollJumpAmount = e.target.value;
        saveState('custom_scroll_jump_amount', STATE.scrollJumpAmount);
    };
    scrollJumpRow.appendChild(scrollJumpLabel);
    scrollJumpRow.appendChild(scrollJumpSelect);
    settingsPanel.appendChild(scrollJumpRow);

    // 快捷跳转方式（键盘/鼠标侧键）
    const scrollJumpModeRow = document.createElement('div');
    scrollJumpModeRow.style.cssText = 'display: flex; align-items: center; justify-content: space-between; padding-bottom: 10px; border-bottom: 1px dashed #ccc;';
    const scrollJumpModeLabel = document.createElement('span');
    scrollJumpModeLabel.innerText = '⌨️🖱️ 快捷跳转触发方式';
    scrollJumpModeLabel.style.cssText = 'font-size: 12px; font-weight: bold; color: #333;';
    const scrollJumpModeSelect = document.createElement('select');
    scrollJumpModeSelect.style.cssText = 'cursor: pointer; font-size: 11px; padding: 2px; max-width: 140px;';
    [
        { value: 'zx', label: '键盘 Z/X 键' },
        { value: 'mouse', label: '🖱️ 鼠标侧边键' }
    ].forEach(opt => {
        const o = document.createElement('option');
        o.value = opt.value; o.innerText = opt.label;
        if (opt.value === STATE.scrollJumpMode) o.selected = true;
        scrollJumpModeSelect.appendChild(o);
    });
    scrollJumpModeSelect.onchange = (e) => {
        STATE.scrollJumpMode = e.target.value;
        saveState('custom_scroll_jump_mode', STATE.scrollJumpMode);
        const showMouse = e.target.value === 'mouse';
        scrollJumpMouseHoldRow.style.display = showMouse ? 'flex' : 'none';
        scrollJumpMouseSpeedRow.style.display = (showMouse && STATE.scrollJumpMouseHold === 'smooth') ? 'flex' : 'none';
        scrollJumpMouseIntervalRow.style.display = (showMouse && STATE.scrollJumpMouseHold === 'interval') ? 'flex' : 'none';
        showToast('⌨️🖱️ 快捷跳转方式已切换为：' + scrollJumpModeSelect.selectedOptions[0].innerText + '（需刷新页面生效）', 'info');
    };
    scrollJumpModeRow.appendChild(scrollJumpModeLabel);
    scrollJumpModeRow.appendChild(scrollJumpModeSelect);
    settingsPanel.appendChild(scrollJumpModeRow);

    // 鼠标侧键长按模式（仅在鼠标模式时显示）
    const scrollJumpMouseHoldRow = document.createElement('div');
    scrollJumpMouseHoldRow.style.cssText = `display: ${STATE.scrollJumpMode === 'mouse' ? 'flex' : 'none'}; align-items: center; justify-content: space-between; padding-bottom: 10px; border-bottom: 1px dashed #ccc;`;
    const scrollJumpMouseHoldLabel = document.createElement('span');
    scrollJumpMouseHoldLabel.innerText = '🖱️ 长按侧键行为';
    scrollJumpMouseHoldLabel.style.cssText = 'font-size: 12px; font-weight: bold; color: #333;';
    const scrollJumpMouseHoldSelect = document.createElement('select');
    scrollJumpMouseHoldSelect.style.cssText = 'cursor: pointer; font-size: 11px; padding: 2px; max-width: 130px;';
    [
        { value: 'jump', label: '单次跳转' },
        { value: 'smooth', label: '平滑滚动' },
        { value: 'interval', label: '间隔滚动' }
    ].forEach(opt => {
        const o = document.createElement('option');
        o.value = opt.value; o.innerText = opt.label;
        if (opt.value === STATE.scrollJumpMouseHold) o.selected = true;
        scrollJumpMouseHoldSelect.appendChild(o);
    });
    scrollJumpMouseHoldSelect.onchange = (e) => {
        STATE.scrollJumpMouseHold = e.target.value;
        saveState('custom_scroll_jump_mouse_hold', STATE.scrollJumpMouseHold);
        scrollJumpMouseSpeedRow.style.display = e.target.value === 'smooth' ? 'flex' : 'none';
        scrollJumpMouseIntervalRow.style.display = e.target.value === 'interval' ? 'flex' : 'none';
    };
    scrollJumpMouseHoldRow.appendChild(scrollJumpMouseHoldLabel);
    scrollJumpMouseHoldRow.appendChild(scrollJumpMouseHoldSelect);
    settingsPanel.appendChild(scrollJumpMouseHoldRow);

    // 平滑滚动速度（仅平滑模式显示）
    const scrollJumpMouseSpeedRow = document.createElement('div');
    scrollJumpMouseSpeedRow.style.cssText = `display: ${STATE.scrollJumpMode === 'mouse' && STATE.scrollJumpMouseHold === 'smooth' ? 'flex' : 'none'}; align-items: center; justify-content: space-between; padding-bottom: 10px; border-bottom: 1px dashed #ccc;`;
    const scrollJumpMouseSpeedLabel = document.createElement('span');
    scrollJumpMouseSpeedLabel.innerText = '🖱️ 长按平滑速度';
    scrollJumpMouseSpeedLabel.style.cssText = 'font-size: 12px; font-weight: bold; color: #333;';
    const scrollJumpMouseSpeedSelect = document.createElement('select');
    scrollJumpMouseSpeedSelect.style.cssText = 'cursor: pointer; font-size: 11px; padding: 2px;';
    [200, 300, 400, 500, 600, 800, 1000, 1500].forEach(n => {
        const o = document.createElement('option');
        o.value = n; o.innerText = n + ' px/s';
        if (n === STATE.scrollJumpMouseSpeed) o.selected = true;
        scrollJumpMouseSpeedSelect.appendChild(o);
    });
    scrollJumpMouseSpeedSelect.onchange = (e) => {
        STATE.scrollJumpMouseSpeed = parseInt(e.target.value);
        saveState('custom_scroll_jump_mouse_speed', STATE.scrollJumpMouseSpeed);
    };
    scrollJumpMouseSpeedRow.appendChild(scrollJumpMouseSpeedLabel);
    scrollJumpMouseSpeedRow.appendChild(scrollJumpMouseSpeedSelect);
    settingsPanel.appendChild(scrollJumpMouseSpeedRow);

    // 间隔时间（仅间隔模式显示）
    const scrollJumpMouseIntervalRow = document.createElement('div');
    scrollJumpMouseIntervalRow.style.cssText = `display: ${STATE.scrollJumpMode === 'mouse' && STATE.scrollJumpMouseHold === 'interval' ? 'flex' : 'none'}; align-items: center; justify-content: space-between; padding-bottom: 10px; border-bottom: 1px dashed #ccc;`;
    const scrollJumpMouseIntervalLabel = document.createElement('span');
    scrollJumpMouseIntervalLabel.innerText = '🖱️ 长按间隔时间';
    scrollJumpMouseIntervalLabel.style.cssText = 'font-size: 12px; font-weight: bold; color: #333;';
    const scrollJumpMouseIntervalWrap = document.createElement('div');
    scrollJumpMouseIntervalWrap.style.cssText = 'display:flex; gap:3px; align-items:center;';
    const scrollJumpMouseIntervalSelect = document.createElement('select');
    scrollJumpMouseIntervalSelect.style.cssText = 'cursor: pointer; font-size: 11px; padding: 2px; width: 72px;';
    const intervalPresets = [30, 50, 100, 150, 200, 300, 400, 500, 600, 800, 1000];
    let _hasCustomInterval = true;
    intervalPresets.forEach(n => {
        const o = document.createElement('option');
        o.value = n; o.innerText = n + 'ms';
        if (n === STATE.scrollJumpMouseInterval) { o.selected = true; _hasCustomInterval = false; }
        scrollJumpMouseIntervalSelect.appendChild(o);
    });
    // 如果当前值是自定义的（不在预设中），追加一个 custom option
    if (_hasCustomInterval && STATE.scrollJumpMouseInterval > 0) {
        const co = document.createElement('option');
        co.value = STATE.scrollJumpMouseInterval;
        co.innerText = STATE.scrollJumpMouseInterval + 'ms';
        co.selected = true;
        scrollJumpMouseIntervalSelect.appendChild(co);
    }
    const scrollJumpMouseIntervalInput = document.createElement('input');
    scrollJumpMouseIntervalInput.type = 'number';
    scrollJumpMouseIntervalInput.min = 10; scrollJumpMouseIntervalInput.max = 5000;
    scrollJumpMouseIntervalInput.value = STATE.scrollJumpMouseInterval;
    scrollJumpMouseIntervalInput.style.cssText = 'width:54px; padding:2px 3px; font-size:11px; border:1px solid #ccc; border-radius:3px; text-align:center;';
    scrollJumpMouseIntervalInput.title = '自定义间隔（ms）';
    const _applyInterval = (val) => {
        STATE.scrollJumpMouseInterval = Math.max(10, Math.min(5000, parseInt(val) || 500));
        saveState('custom_scroll_jump_mouse_interval', STATE.scrollJumpMouseInterval);
    };
    scrollJumpMouseIntervalSelect.onchange = (e) => {
        const v = parseInt(e.target.value);
        _applyInterval(v);
        scrollJumpMouseIntervalInput.value = v;
    };
    scrollJumpMouseIntervalInput.addEventListener('input', () => {
        _applyInterval(scrollJumpMouseIntervalInput.value);
        // 同步下拉框：如果匹配预设则选中，否则取消选中
        const iv = STATE.scrollJumpMouseInterval;
        const matched = [...scrollJumpMouseIntervalSelect.options].find(o => parseInt(o.value) === iv);
        if (matched) matched.selected = true;
        else scrollJumpMouseIntervalSelect.selectedIndex = -1;
    });
    scrollJumpMouseIntervalWrap.appendChild(scrollJumpMouseIntervalSelect);
    scrollJumpMouseIntervalWrap.appendChild(scrollJumpMouseIntervalInput);
    scrollJumpMouseIntervalRow.appendChild(scrollJumpMouseIntervalLabel);
    scrollJumpMouseIntervalRow.appendChild(scrollJumpMouseIntervalWrap);
    settingsPanel.appendChild(scrollJumpMouseIntervalRow);

    // 滚动小球速度设置
    const scrollBallRow = document.createElement('div');
    scrollBallRow.style.cssText = 'padding-bottom: 10px; border-bottom: 1px dashed #ccc;';
    scrollBallRow.innerHTML = '<div style="font-weight:bold; font-size:13px; margin-bottom:6px;">🔽 滚动小球速度设置</div>';
    const makeSpeedRow = (label, key, defVal, opts) => {
        const r = document.createElement('div');
        r.style.cssText = 'display:flex; align-items:center; justify-content:space-between; margin-bottom:4px;';
        const lbl = document.createElement('span');
        lbl.style.cssText = 'font-size:11px; color:#555;';
        lbl.innerText = label;
        r.appendChild(lbl);
        const sel = document.createElement('select');
        sel.style.cssText = 'cursor:pointer; font-size:11px; padding:2px;';
        opts.forEach(o => { const opt = document.createElement('option'); opt.value = o; opt.innerText = o + ' px/s'; if (STATE[key] === o) opt.selected = true; sel.appendChild(opt); });
        sel.onchange = (e) => { STATE[key] = parseInt(e.target.value); saveState(key, STATE[key]); };
        r.appendChild(sel);
        return r;
    };
    scrollBallRow.appendChild(makeSpeedRow('点击速度 1x', 'scrollSpeed1', 80, [40, 60, 80, 100, 120, 160, 200]));
    scrollBallRow.appendChild(makeSpeedRow('点击速度 2x', 'scrollSpeed2', 200, [120, 160, 200, 250, 300, 400, 500]));
    scrollBallRow.appendChild(makeSpeedRow('点击速度 3x', 'scrollSpeed3', 400, [250, 300, 400, 500, 600, 800, 1000]));
    scrollBallRow.appendChild(makeSpeedRow('拖拽最大速度', 'scrollMaxSpeed', 600, [300, 400, 500, 600, 800, 1000, 1500]));
    scrollBallRow.appendChild(makeSpeedRow('拖拽灵敏度', 'scrollSensitivity', 2, [1, 2, 3, 4, 5, 7, 10]));
    settingsPanel.appendChild(scrollBallRow);

    const createKeywordManager = (titleText, stateArray, stateKey, placeholderText = '输入关键词') => {
        const wrap = document.createElement('div');
        wrap.innerHTML = `<div style="font-weight:bold; font-size:13px; margin-bottom:5px;">${titleText}</div>`;
        const inputRow = document.createElement('div');
        inputRow.style.cssText = 'display: flex; gap: 5px;';
        const input = document.createElement('input');
        input.type = 'text'; input.placeholder = placeholderText; input.style.cssText = 'flex:1; padding:2px 5px; font-size:12px;';
        const btn = document.createElement('button');
        btn.innerText = '添加'; btn.style.cssText = 'padding: 2px 8px; font-size:12px; cursor:pointer;';
        inputRow.appendChild(input); inputRow.appendChild(btn);

        const listDiv = document.createElement('div');
        listDiv.style.cssText = 'display: flex; flex-wrap: wrap; margin-top: 5px; max-height: 80px; overflow-y: auto;';

        const render = () => {
            listDiv.innerHTML = '';
            stateArray.forEach(kw => {
                const tag = document.createElement('span');
                tag.className = 'custom-keyword-tag';
                tag.innerHTML = `${kw} <span class="custom-del-btn">×</span>`;
                tag.querySelector('.custom-del-btn').onclick = () => {
                    stateArray.splice(stateArray.indexOf(kw), 1);
                    saveState(stateKey, stateArray);
                    render(); reapplyFilters();
                };
                listDiv.appendChild(tag);
            });
        };
        render();

        btn.onclick = () => {
            const val = input.value.trim();
            if (val && !stateArray.includes(val)) {
                stateArray.push(val); saveState(stateKey, stateArray);
                input.value = ''; render(); reapplyFilters();
            }
        };
        wrap.appendChild(inputRow); wrap.appendChild(listDiv);
        return wrap;
    };

    settingsPanel.appendChild(createKeywordManager('🚫 屏蔽标题关键词', STATE.blocked, 'custom_blocked_keywords', '输入标题关键词'));
    settingsPanel.appendChild(createKeywordManager('👤 屏蔽指定用户', STATE.blockedUsers, 'custom_blocked_users', '输入完整账号或UID数字'));
    settingsPanel.appendChild(createKeywordManager('⭐ 高亮标题关键词', STATE.highlighted, 'custom_highlight_keywords', '输入标题关键词'));

    const btnGroup = document.createElement('div');
    btnGroup.style.cssText = 'display: flex; flex-direction: column; gap: 14px; width: 100%;';

    const createBtn = (text, bgColor) => {
        const b = document.createElement('button');
        b.innerText = text;
        b.style.cssText = `padding: 8px 15px; background-color: ${bgColor}; color: white; border: none; border-radius: 5px; cursor: pointer; font-size: 13px; box-shadow: 0 4px 6px rgba(0,0,0,0.1); width: 100%; font-weight: bold;`;
        b.onmouseover = () => b.style.opacity = '0.8';
        b.onmouseout = () => b.style.opacity = '1';
        return b;
    };

    const btnToggleSet = createBtn('⚙️ 脚本设置', '#6c757d');
    btnToggleSet.onclick = () => showDashboard('settings');

    const btnSelectAll = createBtn('全选 / 取消全选', '#28a745');
    let isAllSelected = false;
    btnSelectAll.onclick = () => {
        isAllSelected = !isAllSelected;
        // 搜索页的卡片没有 tbody 包裹，统一按类名选
        document.querySelectorAll('.custom-thread-checkbox').forEach(cb => {
            if (cb.closest('.custom-hidden')) return;
            cb.checked = isAllSelected;
        });
    };

    // ================= 单帖内容提取与渲染 =================
    // opts.forceAll: 忽略「单帖附件上限」，把剩下的附件也读完（卡片上的「继续读取」用它）
    const _extractSingleThreadRaw = async (cb, opts = {}) => {
        // 搜索页的卡片是 li.pbw，走单独的渲染逻辑
        const _searchCard = cb.closest('.custom-search-card');
        if (_searchCard) return extractSearchCard(cb, _searchCard);
        const tbody = cb.closest('tbody');
        if (!tbody) return;
        const existingBox = tbody.querySelector('.custom-extracted');
        const isRefresh = !!(existingBox && existingBox.dataset.refreshing);
        if (existingBox && !isRefresh) return;
        // 刷新时先保留旧内容占位（原地替换），避免卡片高度骤降导致浏览器钳制滚动位置（表现为“页面后退一下”）
        if (existingBox) {
            delete existingBox.dataset.refreshing;
            existingBox.style.opacity = '0.5';
            existingBox.style.pointerEvents = 'none';
        }
        const restoreOldBox = () => {
            if (!existingBox) return;
            existingBox.style.opacity = '';
            existingBox.style.pointerEvents = '';
            delete existingBox.dataset.refreshing;
        };

        const threadUrl = cb.value;
        markAsRead(threadUrl);
        addViewedTag(findTitleLink(tbody));

        const data = await fetchThreadData(threadUrl);
        if (!data) { restoreOldBox(); return; }

        // 吸顶区（标题容器）：收藏按钮、链接操作面板都挂到这里，滚动时跟着标题一起钉在顶部。
        // 仅多列布局下启用；单列（原始表格）保持原样，避免按钮跑到图片上方
        // 单列也要吸顶：只要建过 .custom-card-head 就把购买条 / 链接面板 / 回复按钮挂进去，
        // 和多列保持一致（单列不搬作者/热度单元格，否则表格列会塌）
        const stickyHost = tbody.querySelector('.custom-card-head');
        if (stickyHost) {
            // 刷新时清掉上一轮的吸顶附属块，避免重复堆积
            stickyHost.querySelectorAll('[data-custom-sticky-part]').forEach(n => n.remove());
        }
        const stickyMount = stickyHost || null;

        const box = document.createElement('div');
        box.className = 'custom-extracted';
        progress('渲染卡片（建图片/链接区）');
        box.style.cssText = 'margin-top:10px; padding-left:25px; display:flex; flex-direction:column; gap:8px; max-width:100%; overflow:hidden; box-sizing:border-box;';

        // ---- 图片 ----
        // 先只渲染前 N 张（设置里的「提取图片数量」），剩下的用「继续加载」按钮按需追加：
        // 合集帖首帖动辄几十张图，一次性铺开会把卡片撑到几千像素、图片同时开几十个连接
        const allImages = (data.allImages && data.allImages.length) ? data.allImages : data.images;
        if (allImages.length > 0) {
            const imgWrap = document.createElement('div');
            const _isScroll = STATE.imageDisplayMode === 'scroll';
            // 多图：统一高度后 flex 换行，一行尽量铺满（竖图也不会独占一行）
            // 单图：保持原始尺寸，只受卡片宽度限制
            const _multiImg = allImages.length > 1;
            imgWrap.className = 'custom-img-wrap' + (_isScroll ? ' custom-img-scroll' : '');
            if (_isScroll) {
                // 横向滚动模式
                imgWrap.style.cssText = 'overflow-x:auto; white-space:nowrap; padding:4px 0; -webkit-overflow-scrolling:touch;';
            }
            let _shown = 0;
            const IMG_MORE_BATCH = 6;
            const _appendImgs = (count) => {
                const slice = allImages.slice(_shown, _shown + count);
                if (_isScroll) {
                    slice.forEach((src) => {
                        const img = document.createElement('img');
                        img.loading = 'lazy'; img.decoding = 'async'; img.fetchPriority = 'low'; img.src = src;
                        img.dataset.idx = _shown++;
                        img.style.cssText = `max-height:${STATE.imageSize}; max-width:100%; object-fit:cover; border-radius:4px; margin-right:6px; cursor:pointer; display:inline-block; vertical-align:top;`;
                        imgWrap.appendChild(img);
                    });
                } else {
                    // 默认纵向堆叠模式（用临时容器接管 innerHTML，再逐个子节点搬进来，保持追加顺序）
                    const tmp = document.createElement('div');
                    const _h = _multiImg ? `max-height:${STATE.imageSize};` : '';
                    tmp.innerHTML = slice.map(src => `<img src="${src}" loading="lazy" decoding="async" fetchpriority="low" data-idx="${_shown++}" style="${_h} max-width:100%; height:auto; object-fit:contain; border-radius:4px; cursor:pointer;">`).join('');
                    while (tmp.firstChild) imgWrap.appendChild(tmp.firstChild);
                }
            };
            _appendImgs(Math.min(STATE.imageCount, allImages.length));

            imgWrap.addEventListener('click', (e) => {
                if (e.target.tagName === 'IMG') {
                    e.preventDefault(); e.stopPropagation();
                    // 灯箱用全量列表，翻页能一直翻到还没加载的图
                    openLightbox(allImages, parseInt(e.target.dataset.idx, 10));
                }
            });
            box.appendChild(imgWrap);

            // 还有没显示的图 → 图片后面挂一个「继续加载」按钮
            if (allImages.length > _shown) {
                const moreBtn = document.createElement('button');
                moreBtn.type = 'button';
                moreBtn.className = 'custom-more-img-btn';
                moreBtn.style.cssText = 'align-self:flex-start; font-size:12px; padding:4px 12px; cursor:pointer; background:#f1f3f5; color:#495057; border:1px solid #ced4da; border-radius:4px; font-weight:bold;';
                const _syncMoreBtn = () => {
                    const left = allImages.length - _shown;
                    if (left > 0) moreBtn.textContent = `🖼 继续加载 ${Math.min(IMG_MORE_BATCH, left)} 张（还剩 ${left} 张）`;
                    else moreBtn.remove();
                };
                _syncMoreBtn();
                moreBtn.onclick = (ev) => {
                    ev.preventDefault(); ev.stopPropagation();
                    _appendImgs(IMG_MORE_BATCH);
                    _syncMoreBtn();
                };
                box.appendChild(moreBtn);
            }
        }

        // ---- 番号搜索条：卡片初始化时已建好，刷新时被清掉的话这里补一次 ----
        if (stickyMount) ensureCodeBar(tbody, stickyMount);

        // ---- 购买主题提示条（.locked 里的"购买主题/记录/已有 N 人购买"），跟着标题一起吸顶 ----
        if (data.locked && data.locked.isPay) {
            const buyBar = document.createElement('div');
            buyBar.className = 'custom-buy-bar';
            buyBar.dataset.customStickyPart = 'buy';

            const info = document.createElement('span');
            info.className = 'custom-buy-info';
            const priceTxt = data.locked.price || '';
            const buyersNum = (String(data.locked.buyers || '').match(/\d+/) || [])[0] || '';
            // 尽量短：卡片窄时少换行（完整文案放在 title 里）
            info.textContent = '🔒 需付 ' + (priceTxt || '金币') + ' 才能浏览'
                + (buyersNum ? ' · 已购 ' + buyersNum + ' 人' : '');
            info.title = data.locked.fullText || info.innerText;
            buyBar.appendChild(info);

            const btns = document.createElement('div');
            btns.className = 'custom-buy-btns';
            const openPayWindow = (url) => {
                if (!url) return;
                if (typeof showWindow === 'function') {
                    try { showWindow('pay', url); return; } catch (err) {}
                }
                GM_openInTab(url, { active: true, insert: true });
            };
            if (data.locked.payUrl) {
                const btnBuy = document.createElement('button');
                btnBuy.type = 'button';
                btnBuy.textContent = '💰 购买主题';
                btnBuy.onclick = (ev) => { ev.preventDefault(); ev.stopPropagation(); openPayWindow(data.locked.payUrl); };
                btns.appendChild(btnBuy);
            }
            if (data.locked.recordUrl) {
                const btnRec = document.createElement('button');
                btnRec.type = 'button';
                btnRec.className = 'custom-buy-record';
                btnRec.textContent = '📋 记录';
                btnRec.onclick = (ev) => { ev.preventDefault(); ev.stopPropagation(); openPayWindow(data.locked.recordUrl); };
                btns.appendChild(btnRec);
            }
            if (btns.children.length) buyBar.appendChild(btns);
            (stickyMount || box).appendChild(buyBar);
        }

        // ---- 隐藏内容（需回复可见） ----
        // 纯购买类锁定已经由上面的提示条展示，没回复链接就不再重复渲染文字块
        if (data.locked && !(data.locked.isPay && !data.locked.replyUrl)) {
            const lockedWrap = document.createElement('div');
            lockedWrap.style.cssText = 'margin-top:6px; border:1px solid #ffc107; border-radius:4px; padding:10px; background:#fffdf5;';

            const lockedMsg = document.createElement('div');
            lockedMsg.style.cssText = 'font-size:12px; color:#856404; margin-bottom:8px;';
            lockedMsg.textContent = '🔒 ' + data.locked.message;
            lockedWrap.appendChild(lockedMsg);

            // 吸顶模式下这一整排回复按钮跟着标题一起钉住，边滚边回复
            const btnRow = document.createElement('div');
            if (stickyMount) {
                btnRow.dataset.customStickyPart = 'reply';
                btnRow.style.cssText = 'display:flex; gap:4px; flex-wrap:wrap; margin:6px 0 2px; max-width:100%; min-width:0;';
            } else {
                btnRow.style.cssText = 'display:flex; gap:8px;';
            }
            // 吸顶区卡片很窄，长按钮会被压成竖排文字，所以换成短标签 + title 兜底
            const _replyBtnStyle = (color) => stickyMount
                ? `flex:1 1 auto; min-width:0; padding:4px 6px; font-size:12px; line-height:1.4; cursor:pointer; background:${color}; color:#fff; border:none; border-radius:4px; font-weight:bold; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;`
                : `font-size:12px; cursor:pointer; padding:5px 12px; background:${color}; color:#fff; border:none; border-radius:3px; font-weight:bold;`;
            const _replyLabel = (full, short) => stickyMount ? short : full;

            if (data.locked.replyUrl) {
                const btnReply = document.createElement('button');
                btnReply.type = 'button';
                btnReply.textContent = _replyLabel('💬 新窗口回复', '💬 新窗口');
                btnReply.title = '新窗口回复';
                btnReply.style.cssText = _replyBtnStyle('#28a745');
                btnReply.onclick = (e) => {
                    e.preventDefault(); e.stopPropagation();
                    GM_openInTab(data.locked.replyUrl, { active: true, insert: true });
                };
                btnRow.appendChild(btnReply);

                // 快速回复（论坛内置弹窗）
                const btnQuickReply = document.createElement('button');
                btnQuickReply.type = 'button';
                btnQuickReply.textContent = _replyLabel('⚡ 快速回复', '⚡ 快速');
                btnQuickReply.title = '快速回复（论坛弹窗，手动提交）';
                btnQuickReply.style.cssText = _replyBtnStyle('#17a2b8');
                btnQuickReply.onclick = (e) => {
                    e.preventDefault(); e.stopPropagation();
                    if (typeof showWindow === 'function') {
                        showWindow('reply', data.locked.replyUrl);

                        // 等弹窗加载完，拦截表单提交
                        const interceptReply = () => {
                            const form = document.getElementById('postform');
                            if (!form) { setTimeout(interceptReply, 200); return; }

                            // 移除 onsubmit 属性（防止 ajaxpost 执行）
                            form.removeAttribute('onsubmit');
                            form.setAttribute('onsubmit', 'return false;');

                            // 覆盖成功回调（兜底）
                            window.succeedhandle_reply = (locationhref, message) => {
                                try { hideWindow('reply'); } catch(err) {}
                                showToast('✅ 回复成功', 'success');
                                btnRefresh.click();
                            };

                            // 用 capture 阶段拦截 submit 事件（在论坛绑定的 listener 之前）
                            form.addEventListener('submit', async (ev) => {
                                ev.preventDefault();
                                ev.stopPropagation();
                                ev.stopImmediatePropagation();

                                const submitBtn = form.querySelector('#postsubmit');
                                if (submitBtn) { submitBtn.disabled = true; submitBtn.querySelector('span').textContent = '回复中...'; }

                                try {
                                    // 用 URLSearchParams 编码（与论坛原生一致）
                                    const params = new URLSearchParams(new FormData(form));
                                    const actionUrl = form.getAttribute('action');
                                    // 确保 URL 有 inajax=1
                                    const url = actionUrl.includes('inajax=') ? actionUrl : actionUrl + '&inajax=1';

                                    const resp = await fetch(url, {
                                        method: 'POST',
                                        body: params.toString(),
                                        credentials: 'include',
                                        headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' }
                                    });
                                    const text = await resp.text();

                                    try { hideWindow('reply'); } catch(err) {}
                                    showToast('✅ 回复成功', 'success');
                                    btnRefresh.click();
                                } catch (err) {
                                    try { hideWindow('reply'); } catch(e2) {}
                                    showToast('❌ 回复失败: ' + err.message, 'error');
                                }

                                if (submitBtn) { submitBtn.disabled = false; submitBtn.querySelector('span').textContent = '参与/回复主题'; }
                                return false;
                            }, true); // capture: true
                        };

                        // 延迟等待弹窗 inline script 执行完毕
                        setTimeout(interceptReply, 600);
                    } else {
                        GM_openInTab(data.locked.replyUrl, { active: true, insert: true });
                    }
                };
                btnRow.appendChild(btnQuickReply);

                // 一键快速回复（固定文本自动发送）
                const btnAutoReply = document.createElement('button');
                btnAutoReply.type = 'button';
                const _autoLabel = _replyLabel('🚀 一键回复', '🚀 一键');
                btnAutoReply.textContent = _autoLabel;
                btnAutoReply.title = '一键回复：自动填入固定文本并提交';
                btnAutoReply.style.cssText = _replyBtnStyle('#e67e22');
                btnAutoReply.onclick = (e) => {
                    e.preventDefault(); e.stopPropagation();
                    const replyText = STATE.quickReplyText || '谢谢楼主分享';
                    btnAutoReply.textContent = stickyMount ? '发送中' : '发送中...';
                    btnAutoReply.disabled = true;

                    if (typeof showWindow === 'function') {
                        showWindow('reply', data.locked.replyUrl);

                        // 等弹窗加载完，填入文字并自动提交
                        const interceptAutoReply = () => {
                            const form = document.getElementById('postform');
                            if (!form) { setTimeout(interceptAutoReply, 200); return; }

                            // 填入回复内容
                            const msgBox = form.querySelector('#postmessage');
                            if (msgBox) { msgBox.value = replyText; msgBox.focus(); }

                            // 移除 onsubmit，手动提交
                            form.removeAttribute('onsubmit');
                            form.setAttribute('onsubmit', 'return false;');

                            // 覆盖回调防跳转
                            window.succeedhandle_reply = (locationhref, message) => {
                                try { hideWindow('reply'); } catch(err) {}
                                showToast('✅ 一键回复成功', 'success');
                                btnRefresh.click();
                                btnAutoReply.textContent = _autoLabel;
                                btnAutoReply.disabled = false;
                            };

                            // 拦截提交
                            form.addEventListener('submit', async (ev) => {
                                ev.preventDefault(); ev.stopPropagation(); ev.stopImmediatePropagation();
                                try {
                                    const params = new URLSearchParams(new FormData(form));
                                    const actionUrl = form.getAttribute('action');
                                    const url = actionUrl.includes('inajax=') ? actionUrl : actionUrl + '&inajax=1';
                                    await fetch(url, {
                                        method: 'POST', body: params.toString(), credentials: 'include',
                                        headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' }
                                    });
                                    try { hideWindow('reply'); } catch(err) {}
                                    showToast('✅ 一键回复成功', 'success');
                                    btnRefresh.click();
                                } catch (err) {
                                    showToast('❌ 回复失败: ' + err.message, 'error');
                                }
                                btnAutoReply.textContent = _autoLabel;
                                btnAutoReply.disabled = false;
                                return false;
                            }, true);

                            // 自动提交
                            setTimeout(() => {
                                const submitBtn = form.querySelector('#postsubmit');
                                if (submitBtn) submitBtn.click();
                            }, 500);
                        };

                        setTimeout(interceptAutoReply, 600);
                    } else {
                        GM_openInTab(data.locked.replyUrl, { active: true, insert: true });
                        btnAutoReply.textContent = _autoLabel;
                        btnAutoReply.disabled = false;
                    }
                };
                btnRow.appendChild(btnAutoReply);
            }

            const btnRefresh = document.createElement('button');
            btnRefresh.type = 'button';
            const _refreshLabel = _replyLabel('🔄 已回复，刷新查看', '🔄 刷新');
            btnRefresh.textContent = _refreshLabel;
            btnRefresh.title = '已回复，刷新查看';
            btnRefresh.style.cssText = _replyBtnStyle('#007bff');
            btnRefresh.onclick = async (e) => {
                e.preventDefault(); e.stopPropagation();
                if (btnRefresh.disabled) return;
                btnRefresh.textContent = stickyMount ? '刷新中' : '正在刷新...';
                btnRefresh.disabled = true;
                try {
                    // 清除缓存
                    delete STATE.threadCache[threadUrl];
                    // 标记刷新模式：extractSingleThread 会原地替换内容，不先删除，避免整页滚动位置跳动
                    const curBox = tbody.querySelector('.custom-extracted');
                    if (curBox) curBox.dataset.refreshing = '1';
                    await extractSingleThread(cb);
                } catch (err) {
                    showToast('❌ 刷新失败: ' + err.message, 'error');
                } finally {
                    btnRefresh.textContent = _refreshLabel;
                    btnRefresh.disabled = false;
                }
            };
            btnRow.appendChild(btnRefresh);
            // 多列模式下整排回复按钮搬进吸顶区，正文只留提示文字
            (stickyMount || lockedWrap).appendChild(btnRow);
            box.appendChild(lockedWrap);
        }

        // ---- 收藏按钮（列表页提取区，位于图片下方、链接上方） ----
        (() => {
            // 兼容两种链接形态：forum.php?mod=viewthread&tid=123 与伪静态 /thread-123-1-1.html
            const _bmTid = tidFromHref(threadUrl);
            if (_bmTid) {
                const _bmTitle = (() => {
                    const link = findTitleLink(tbody);
                    return link ? link.innerText.trim() : threadUrl;
                })();
                const bmRow = document.createElement('div');
                // 列表页吸顶区里的按钮一律用扁平小方块：竖排大圆球太占位置
                const isCircle = false;
                bmRow.dataset.customStickyPart = 'bm';
                bmRow.style.cssText = 'display:flex; gap:6px; margin:6px 0 2px; max-width:100%; min-width:0; flex-wrap:nowrap;';
                const _mkBmBtn = (type, label, shortLabel, bgColor, icon) => {
                    const _curType = getBookmarkType(_bmTid);
                    const btn = document.createElement('button');
                    btn.type = 'button';
                    btn.innerHTML = `<span style="font-size:12px;">${icon}</span> ${shortLabel}`;
                    btn.title = label;
                    btn.style.cssText = `flex:1; padding:5px 6px; font-size:12px; cursor:pointer; background:${bgColor}; color:#fff; border:none; border-radius:4px; font-weight:bold; opacity:${_curType === type ? '1' : '0.5'}; transition:opacity 0.15s; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; min-width:0; line-height:1.4;`;
                    btn.onmouseover = () => { btn.style.opacity = '1'; };
                    btn.onmouseout = () => { if (getBookmarkType(_bmTid) !== type) btn.style.opacity = '0.5'; };
                    btn.onclick = (ev) => {
                        ev.preventDefault(); ev.stopPropagation();
                        if (isBookmarked(_bmTid) && getBookmarkType(_bmTid) === type) {
                            removeBookmark(_bmTid);
                            showToast('已取消收藏', 'info');
                            bmRow.querySelectorAll('button').forEach(b => {
                                const bmType = b.dataset.bmType;
                                if (bmType) b.style.opacity = '0.5';
                            });
                        } else {
                            const result = addBookmark(_bmTid, _bmTitle, threadUrl, type);
                            showToast(result === 'updated' ? `已更新收藏为${type === 'important' ? '重要' : '一般'}` : `已收藏为${type === 'important' ? '重要⭐' : '一般📌'}`, 'success');
                            bmRow.querySelectorAll('button').forEach(b => {
                                const bmType = b.dataset.bmType;
                                if (bmType) b.style.opacity = bmType === type ? '1' : '0.5';
                            });
                        }
                        updateListBmBtns();
                    };
                    btn.dataset.bmType = type;
                    return btn;
                };
                bmRow.appendChild(_mkBmBtn('important', '收藏为重要帖子', '重要', '#dc3545', '⭐'));
                bmRow.appendChild(_mkBmBtn('normal', '收藏为一般帖子', '一般', '#007bff', '📌'));
                const openThreadBtn = document.createElement('button');
                openThreadBtn.type = 'button';
                openThreadBtn.innerHTML = '<span style="font-size:12px;">📂</span> 打开';
                openThreadBtn.title = '打开帖子';
                openThreadBtn.style.cssText = 'flex:1; padding:5px 6px; font-size:12px; cursor:pointer; background:#28a745; color:#fff; border:none; border-radius:4px; font-weight:bold; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; min-width:0; line-height:1.4;';
                openThreadBtn.onclick = (ev) => {
                    ev.preventDefault(); ev.stopPropagation();
                    GM_openInTab(threadUrl, { active: false, insert: true });
                    // 在按钮附近显示大号提示
                    const rect = openThreadBtn.getBoundingClientRect();
                    const toast = document.createElement('div');
                    toast.style.cssText = `position:fixed; z-index:300001; background:#28a745; color:#fff; padding:10px 20px; border-radius:8px; font-size:18px; font-weight:bold; box-shadow:0 4px 12px rgba(0,0,0,0.3); transition:opacity 0.4s; pointer-events:none; left:${rect.left + rect.width/2}px; top:${rect.top - 50}px; transform:translate(-50%, 0); white-space:nowrap;`;
                    toast.textContent = '✅ 已打开';
                    document.body.appendChild(toast);
                    setTimeout(() => { toast.style.opacity = '0'; }, 2000);
                    setTimeout(() => { toast.remove(); }, 2500);
                };
                bmRow.appendChild(openThreadBtn);
                (stickyMount || box).appendChild(bmRow);
            }
        })();

        // ---- 资源链接：磁力/ed2k/种子合并为一个文本框 ----
        const allLinks = [];

        data.magnets.forEach(m => allLinks.push(m));
        data.ed2ks.forEach(link => allLinks.push(link));

        // 附件预算：合集帖首帖可能挂几十个种子/TXT，全读会打出几百个请求（实测卡 30 秒）。
        // 默认只读前 N 个，剩下的给一个「继续读取」按钮，点了再补（分批走同一个并发闸门）。
        const _budget = opts.forceAll ? Infinity : Math.max(1, parseInt(STATE.attachLimit, 10) || 12);
        let _left = _budget;
        const _torrents = data.torrents.slice(0, _left); _left -= _torrents.length;
        const _txts = data.txts.slice(0, Math.max(0, _left)); _left -= _txts.length;
        const _archives = data.archives.slice(0, Math.max(0, _left)); _left -= _archives.length;
        const _skipped = (data.torrents.length - _torrents.length)
            + (data.txts.length - _txts.length)
            + (data.archives.length - _archives.length);

        // 种子 → 磁力链接转换
        for (const t of _torrents) {
            const result = await torrentToMagnet(t.href);
            if (result.magnet) allLinks.push(result.magnet);
        }

        // 收集 TXT 内容（独立 + 压缩包）
        const allTexts = [];
        for (const txt of _txts) {
            try {
                const content = await fetchTxtContent(txt.href, threadUrl);
                if (content) allTexts.push({ name: txt.name, content });
            } catch (err) {
                allTexts.push({ name: txt.name, content: `[读取失败: ${err.message}]` });
            }
        }
        for (const archive of _archives) {
            try {
                const result = await fetchAndExtractArchive(archive.href, archive.type);
                if (result.error) {
                    allTexts.push({ name: `${archive.name} (${archive.type})`, content: `[${result.error}]` });
                } else if (result.txtFiles) {
                    result.txtFiles.forEach(tf => allTexts.push({ name: `${archive.name} / ${tf.filename}`, content: tf.content }));
                }
            } catch (err) {
                allTexts.push({ name: `${archive.name}`, content: `[解压失败: ${err.message}]` });
            }
        }

        const hasResources = allLinks.length > 0 || allTexts.length > 0;
        if (hasResources) {
            const resWrap = document.createElement('div');
            resWrap.style.cssText = 'display:flex; flex-direction:column; gap:4px;';

            // 从 TXT 内容中提取离线链接
            const txtLinks = [];
            allTexts.forEach(t => {
                const magnetMatches = t.content.match(/magnet:\?xt=urn:btih:[0-9a-zA-Z]{32,40}/gi) || [];
                const ed2kMatches = t.content.match(/ed2k:\/\/\|file\|[^|]+\|\d+\|[a-fA-F0-9]{32}\|/gi) || [];
                [...magnetMatches, ...ed2kMatches].forEach(link => {
                    if (!allLinks.includes(link) && !txtLinks.includes(link)) txtLinks.push(link);
                });
            });
            const everyLink = [...allLinks, ...txtLinks];
            progress('渲染链接列表 ' + everyLink.length + ' 条');

            // 本楼所属帖子的标题（用于「推送+标题」改名）
            const postTitle = (() => {
                const a = findTitleLink(tbody);
                return a ? a.innerText.trim().replace(/\s+/g, ' ') : '';
            })();

            // 一键推送函数（日志同步到115面板，实现见 offline115PushLinks）
            // folderNameOverride: 传入则使用该文件夹名（离线保存目录仍用面板原设置），否则用面板新建文件夹输入框
            const pushLinksTo115 = async (links, btn, folderNameOverride) => {
                return offline115PushLinks(links, btn, { folderNameOverride, logTag: '从帖子提取推送' });
            };

            // 链接合并文本框
            if (everyLink.length > 0) {
                const linkContent = everyLink.join('\n');
                const linkWrap = document.createElement('div');
                linkWrap.dataset.customStickyPart = 'links';
                linkWrap.style.cssText = 'border:1px solid #dee2e6; border-radius:4px; padding:8px; background:#fdfdfd;';
                const linkHeader = document.createElement('div');
                linkHeader.className = 'custom-link-header';
                linkHeader.style.cssText = 'display:flex; align-items:center; justify-content:space-between; margin-bottom:6px; flex-wrap:wrap; gap:4px;';
                const linkInfo = document.createElement('span');
                linkInfo.style.cssText = 'font-size:12px; font-weight:bold; color:#495057;';
                linkInfo.textContent = `🔗 链接 (${everyLink.length} 条：${data.magnets.length} 磁力 / ${data.ed2ks.length} ed2k / ${data.torrents.length} 种子${txtLinks.length > 0 ? ' / ' + txtLinks.length + ' TXT中' : ''})`;
                linkHeader.appendChild(linkInfo);

                const linkBtnRow = document.createElement('div');
                linkBtnRow.className = 'custom-link-btn-row';
                linkBtnRow.style.cssText = 'display:flex; gap:4px; flex-wrap:wrap;';

                const linkCopyBtn = document.createElement('button');
                linkCopyBtn.type = 'button'; linkCopyBtn.textContent = '复制全部';
                linkCopyBtn.style.cssText = 'font-size:12px; cursor:pointer; padding:4px 12px; background:#6c757d; color:#fff; border:none; border-radius:3px; font-weight:bold;';
                linkCopyBtn.onclick = (ev) => { ev.preventDefault(); ev.stopPropagation(); navigator.clipboard.writeText(linkContent).then(() => { linkCopyBtn.textContent = '已复制'; setTimeout(() => linkCopyBtn.textContent = '复制全部', 2000); }); };
                linkBtnRow.appendChild(linkCopyBtn);

                const pushAllBtn = document.createElement('button');
                pushAllBtn.type = 'button'; pushAllBtn.textContent = '☁️ 一键推送全部';
                pushAllBtn.style.cssText = 'font-size:12px; cursor:pointer; padding:4px 24px; background:#fd7e14; color:#fff; border:none; border-radius:3px; font-weight:bold;';
                pushAllBtn.onclick = (ev) => { ev.preventDefault(); ev.stopPropagation(); pushLinksTo115(everyLink, pushAllBtn); };
                linkBtnRow.appendChild(pushAllBtn);

                // 推送全部并按帖子标题重命名
                linkBtnRow.appendChild(offline115MakeTitleBtn(pushAllBtn, everyLink, postTitle, '☁️ 推送+标题'));

                // 按帖子标题新建文件夹并推送全部链接
                const pushFolderBtn = document.createElement('button');
                pushFolderBtn.type = 'button'; pushFolderBtn.textContent = '📁 按标题建文件夹推送';
                pushFolderBtn.title = '按帖子标题新建文件夹，并将全部链接推送到该文件夹';
                pushFolderBtn.style.cssText = 'font-size:12px; cursor:pointer; padding:4px 24px; background:#0d6efd; color:#fff; border:none; border-radius:3px; font-weight:bold;';
                pushFolderBtn.onclick = (ev) => {
                    ev.preventDefault(); ev.stopPropagation();
                    const titleLink = findTitleLink(tbody);
                    let folderName = titleLink ? titleLink.innerText.trim() : '';
                    // 过滤文件名非法字符并限制长度
                    folderName = folderName.replace(/[\\/:*?"<>|]/g, '_').replace(/\s+/g, ' ').trim().slice(0, 100);
                    if (!folderName) { showToast('未找到帖子标题，无法新建文件夹', 'error'); return; }
                    pushLinksTo115(everyLink, pushFolderBtn, folderName);
                };
                linkBtnRow.appendChild(pushFolderBtn);

                linkHeader.appendChild(linkBtnRow);
                linkWrap.appendChild(linkHeader);

                // 逐行链接 + 每行推送按钮
                const linkListDiv = document.createElement('div');
                linkListDiv.className = 'custom-link-list';
                // 多列卡片里链接面板是吸顶的一部分，列表高度压小一点，避免吸顶区过高
                const linkListMax = stickyHost ? '110px' : '200px';
                linkListDiv.style.cssText = `max-height:${linkListMax}; overflow-y:auto; background:#f8f9fa; padding:8px; border-radius:3px;`;
                // 合集帖可能有几百条链接，一次全建出来会把整页撑到几万个节点，
                // 之后每次样式重算/排版都变成整页级别（真实页面上实测单次几百毫秒到几十秒）。
                // 先建前 60 条，其余点「展开全部」再建
                const LINK_ROW_MAX = 60;
                const _renderRows = (from, count) => {
                    progress('渲染链接行 ' + Math.min(from + count, everyLink.length) + '/' + everyLink.length);
                    const frag = document.createDocumentFragment();
                    everyLink.slice(from, from + count).forEach(link => {
                        const lineDiv = document.createElement('div');
                        lineDiv.className = 'custom-link-row';
                        lineDiv.style.cssText = 'display:flex; align-items:center; gap:4px; padding:2px 0; border-bottom:1px solid #eee;';
                        const linkText = document.createElement('span');
                        linkText.style.cssText = 'flex:1; font-size:11px; word-break:break-all; font-family:monospace;';
                        linkText.textContent = link;
                        lineDiv.appendChild(linkText);

                        const lineCopyBtn = document.createElement('button');
                        lineCopyBtn.type = 'button'; lineCopyBtn.textContent = '复制';
                        lineCopyBtn.style.cssText = 'font-size:11px; cursor:pointer; padding:2px 8px; background:#6c757d; color:#fff; border:none; border-radius:3px; flex-shrink:0; font-weight:bold;';
                        lineCopyBtn.onclick = (ev) => { ev.preventDefault(); ev.stopPropagation(); navigator.clipboard.writeText(link).then(() => { lineCopyBtn.textContent = '已复制'; setTimeout(() => lineCopyBtn.textContent = '复制', 1500); }); };
                        lineDiv.appendChild(lineCopyBtn);

                        const linePushBtn = document.createElement('button');
                        linePushBtn.type = 'button'; linePushBtn.textContent = '☁️';
                        linePushBtn.style.cssText = 'font-size:12px; cursor:pointer; padding:2px 16px; background:#fd7e14; color:#fff; border:none; border-radius:3px; flex-shrink:0; font-weight:bold;';
                        linePushBtn.title = '推送到115';
                        linePushBtn.onclick = (ev) => { ev.preventDefault(); ev.stopPropagation(); pushLinksTo115([link], linePushBtn); };
                        lineDiv.appendChild(linePushBtn);

                        // 推送单条并按帖子标题重命名
                        lineDiv.appendChild(offline115MakeTitleBtn(linePushBtn, [link], postTitle, '☁️✏️'));

                        frag.appendChild(lineDiv);
                    });
                    linkListDiv.appendChild(frag);
                    return Math.min(from + count, everyLink.length);
                };
                let _renderedRows = _renderRows(0, LINK_ROW_MAX);
                if (everyLink.length > LINK_ROW_MAX) {
                    // 剩下的链接按需再建，避免一上来就把 DOM 撑爆
                    const moreRowsBtn = document.createElement('button');
                    moreRowsBtn.type = 'button';
                    moreRowsBtn.textContent = '展开其余 ' + (everyLink.length - LINK_ROW_MAX) + ' 条';
                    moreRowsBtn.style.cssText = 'font-size:11px; margin-top:4px; cursor:pointer; padding:3px 10px; background:#e9ecef; border:1px solid #ccc; border-radius:3px;';
                    moreRowsBtn.onclick = (ev) => {
                        ev.preventDefault(); ev.stopPropagation();
                        _renderedRows = _renderRows(_renderedRows, everyLink.length);
                        moreRowsBtn.remove();
                    };
                    linkListDiv.appendChild(moreRowsBtn);
                }
                linkWrap.appendChild(linkListDiv);

                if (everyLink.length > 10) {
                    const linkToggle = document.createElement('button');
                    linkToggle.type = 'button'; linkToggle.textContent = '展开全文';
                    linkToggle.style.cssText = 'font-size:12px; margin-top:4px; cursor:pointer; padding:4px 12px; background:#e9ecef; border:1px solid #ccc; border-radius:3px; font-weight:bold;';
                    linkToggle.onclick = (ev) => { ev.preventDefault(); ev.stopPropagation(); if (linkListDiv.style.maxHeight === linkListMax) { linkListDiv.style.maxHeight = 'none'; linkToggle.textContent = '收起'; } else { linkListDiv.style.maxHeight = linkListMax; linkToggle.textContent = '展开全文'; } };
                    linkWrap.appendChild(linkToggle);
                }
                // 链接面板挂到吸顶区（跟着标题一起钉住），没有吸顶容器时退回原位置
                (stickyMount || resWrap).appendChild(linkWrap);
            }

            // TXT 内容合并文本框
            if (allTexts.length > 0) {
                const mergedContent = allTexts.map(t =>
                    `━━━━ ${t.name} ━━━━\n${t.content}`
                ).join('\n\n');

                const txtWrap = document.createElement('div');
                txtWrap.style.cssText = 'margin-top:6px; border:1px solid #dee2e6; border-radius:4px; padding:8px; background:#fdfdfd;';

                const txtHeader = document.createElement('div');
                txtHeader.style.cssText = 'display:flex; align-items:center; justify-content:space-between; margin-bottom:6px;';
                txtHeader.innerHTML = `<span style="font-size:12px; font-weight:bold; color:#495057;">📄 TXT 内容 (${allTexts.length} 个文件)</span>`;

                const copyBtn = document.createElement('button');
                copyBtn.type = 'button'; copyBtn.textContent = '复制全文';
                copyBtn.style.cssText = 'font-size:12px; cursor:pointer; padding:4px 12px; background:#6c757d; color:#fff; border:none; border-radius:3px; font-weight:bold;';
                copyBtn.onclick = (ev) => { ev.preventDefault(); ev.stopPropagation(); navigator.clipboard.writeText(mergedContent).then(() => { copyBtn.textContent = '已复制'; setTimeout(() => copyBtn.textContent = '复制全文', 2000); }); };
                txtHeader.appendChild(copyBtn);
                txtWrap.appendChild(txtHeader);

                const pre = document.createElement('pre');
                pre.textContent = mergedContent;
                pre.style.cssText = 'max-height:200px; overflow-y:auto; background:#f8f9fa; padding:8px; border-radius:3px; font-size:11px; white-space:pre-wrap; word-break:break-all; margin:0;';
                txtWrap.appendChild(pre);

                if (mergedContent.length > 500) {
                    const toggleBtn = document.createElement('button');
                    toggleBtn.type = 'button'; toggleBtn.textContent = '展开全文';
                    toggleBtn.style.cssText = 'font-size:12px; margin-top:4px; cursor:pointer; padding:4px 12px; background:#e9ecef; border:1px solid #ccc; border-radius:3px; font-weight:bold;';
                    toggleBtn.onclick = (ev) => { ev.preventDefault(); ev.stopPropagation(); if (pre.style.maxHeight === '200px') { pre.style.maxHeight = 'none'; toggleBtn.textContent = '收起'; } else { pre.style.maxHeight = '200px'; toggleBtn.textContent = '展开全文'; } };
                    txtWrap.appendChild(toggleBtn);
                }
                resWrap.appendChild(txtWrap);
            }
            // 链接面板已被搬到吸顶区，resWrap 可能空了
            if (resWrap.children.length > 0) box.appendChild(resWrap);
        }

        // 附件被预算截断：给一条提示 + 「继续读取」，而不是一次性把上百个请求打出去
        if (_skipped > 0) {
            const tip = document.createElement('div');
            tip.style.cssText = 'display:flex; align-items:center; gap:6px; flex-wrap:wrap; font-size:12px; color:#856404; background:#fffdf5; border:1px solid #ffe08a; border-radius:4px; padding:6px 8px;';
            const tipText = document.createElement('span');
            tipText.textContent = `📎 还有 ${_skipped} 个附件没读（单帖上限 ${STATE.attachLimit}，可在设置里调大）`;
            tip.appendChild(tipText);
            const moreBtn = document.createElement('button');
            moreBtn.type = 'button';
            moreBtn.textContent = `继续读取这 ${_skipped} 个`;
            moreBtn.style.cssText = 'flex:0 0 auto; cursor:pointer; font-size:12px; padding:3px 10px; background:#e6a700; color:#fff; border:none; border-radius:4px; font-weight:bold;';
            moreBtn.onclick = (ev) => {
                ev.preventDefault(); ev.stopPropagation();
                moreBtn.disabled = true; moreBtn.textContent = '读取中...';
                if (existingBox && existingBox.isConnected) existingBox.remove();
                else if (box.isConnected) box.remove();
                extractSingleThread(cb, { forceAll: true });
            };
            tip.appendChild(moreBtn);
            box.appendChild(tip);
        }

        // 用 rAF 批量插入 DOM，减少画面抖动（刷新时原地替换旧内容，不产生高度塌陷）
        // 多列模式下链接面板/购买条被搬进了吸顶区，box 里可能一张图都没有——
        // 这种帖子（无图 + 需购买）不能因为 box 空就当"没提取到"，否则永远不会生成
        // .custom-extracted：卡片没有"已提取"标记，刷新按钮和跳过逻辑都会失效
        const _stickyHasResult = !!(stickyMount && stickyMount.querySelector('.custom-buy-bar, .custom-link-header'));
        if (box.innerHTML || _stickyHasResult) {
            requestAnimationFrame(() => {
                if (existingBox && existingBox.isConnected) existingBox.replaceWith(box);
                else {
                    const _host = tbody.querySelector('th');
                    if (_host) _host.appendChild(box);
                }
            });
        } else {
            restoreOldBox();
        }
    };
    // 卡顿归因用：抓取之后的「把结果画到卡片上」整段记成一个执行段
    const extractSingleThread = async (cb, opts) => {
        const _sp = _spanStart('提取结果渲染到卡片');
        try { return await _extractSingleThreadRaw(cb, opts); } finally { _spanEnd(_sp); }
    };

    const btnExtract = createBtn('提取内容 (图/磁力/种子/txt/压缩包)', '#ffc107');
    btnExtract.style.color = '#333';
    btnExtract.onclick = async () => {
        let cbs = [...document.querySelectorAll('.custom-thread-checkbox:checked')];
        if (cbs.length === 0) return alert('请先勾选帖子。');

        btnExtract.innerText = '正在提取...';
        btnExtract.disabled = true;

        if (STATE.concurrentEnabled) {
            // 并发模式：分批并行处理
            const CONCURRENCY = STATE.concurrentCount;
            const DELAY = STATE.concurrentDelay;
            for (let i = 0; i < cbs.length; i += CONCURRENCY) {
                const batch = cbs.slice(i, i + CONCURRENCY);
                btnExtract.innerText = `提取中... (${i + 1}-${Math.min(i + CONCURRENCY, cbs.length)}/${cbs.length})`;
                await Promise.all(batch.map(cb => extractSingleThread(cb)));
                if (fetchFailStreak() >= 3) {
                    logToFile('[提取中止] 连续 ' + fetchFailStreak() + ' 个帖子抓不到正文，已停止提取（可能触发了站点访问验证）');
                    showToast('⚠️ 连续抓不到帖子内容，已停止提取。稍等一会儿刷新页面再试', 'error');
                    break;
                }
                if (i + CONCURRENCY < cbs.length) {
                    await new Promise(r => setTimeout(r, DELAY));
                }
            }
        } else {
            // 顺序模式：逐条处理
            if (cbs.length > 1) btnExtract.textContent = '提取中... (共 ' + cbs.length + ' 帖)';
            // 帖子多时（排行榜一页 100 帖）先处理屏幕里看得见的卡片，用户不用等下面的；
            // 每张处理完歇一小会儿，把主线程让给点击和滚动
            if (cbs.length > 12) {
                const _mid = window.innerHeight / 2;
                const _dist = (cb) => {
                    const r = cb.getBoundingClientRect();
                    return r.height ? Math.abs(r.top + r.height / 2 - _mid) : 1e9;
                };
                cbs = cbs.map(cb => [cb, _dist(cb)]).sort((a, b) => a[1] - b[1]).map(p => p[0]);
            }
            for (let i = 0; i < cbs.length; i++) {
                await extractSingleThread(cbs[i]);
                // 站点开始返回「不是帖子页」的内容（访问验证 / 登录 / 404）就停下来：
                // 继续刷只会让拦截更狠，而且这时候最容易出现「页面无响应」
                if (fetchFailStreak() >= 3) {
                    logToFile('[提取中止] 连续 ' + fetchFailStreak() + ' 个帖子抓不到正文，已停止提取（可能触发了站点访问验证）');
                    showToast('⚠️ 连续抓不到帖子内容，已停止提取。稍等一会儿刷新页面再试', 'error');
                    break;
                }
                if (cbs.length > 12 && i + 1 < cbs.length) {
                    // 请求之间留间隔：一次性几十个请求打过去，既容易被 WAF 拦，也让主线程一直有活干
                    await new Promise(r => setTimeout(r, 200));
                }
            }
        }
        btnExtract.innerText = '提取内容 (图/磁力/种子/txt/压缩包)';
        btnExtract.disabled = false;
    };

    const btnOpen = createBtn('打开选中帖子', '#007bff');
    btnOpen.onclick = () => {
        const cbs = document.querySelectorAll('.custom-thread-checkbox:checked');
        if (cbs.length === 0) return alert('请勾选帖子。');

        if (confirm(`确认打开 ${cbs.length} 个帖子？`)) {
            cbs.forEach(cb => {
                markAsRead(cb.value);
                const tbody = cb.closest('tbody');
                addViewedTag(findTitleLink(tbody));

                GM_openInTab(cb.value, { active: false, insert: true });
            });
        }
    };

    // ================= 115 离线下载面板 =================
    const offline115Panel = document.createElement('div');
    offline115Panel.style.cssText = 'display:none; flex-direction:column; gap:8px; background:white; padding:15px; border:1px solid #ccc; border-radius:5px; box-shadow:0 4px 6px rgba(0,0,0,0.1); width:280px;';

    offline115Panel.innerHTML = `
        <div style="font-weight:bold; font-size:13px; color:#333; border-bottom:1px dashed #ccc; padding-bottom:8px;">☁️ 115 离线下载</div>
        <div>
            <div style="font-size:12px; color:#555; margin-bottom:4px;">离线保存目录</div>
            <div style="display:flex; gap:4px;">
                <div id="offline115-cid-display" style="flex:1; padding:4px 6px; font-size:12px; border:1px solid #ccc; border-radius:3px; background:#f8f9fa; min-height:18px; display:flex; align-items:center; cursor:pointer;" title="点击选择目录">${STATE.offline115CidName}</div>
                <input type="hidden" id="offline115-cid" value="${STATE.offline115Cid}">
                <button type="button" id="offline115-pick-folder" style="padding:4px 8px; font-size:12px; cursor:pointer; background:#17a2b8; color:#fff; border:none; border-radius:3px;">📁</button>
            </div>
        </div>
        <div id="offline115-favorites" style="display:none; margin-top:2px;"></div>
        <div>
            <div style="font-size:12px; color:#555; margin-bottom:4px;">新建文件夹（可选）</div>
            <div style="display:flex; gap:4px;">
                <input type="text" id="offline115-newfolder" value="${STATE.offline115NewFolder.replace(/"/g, '&quot;')}" style="flex:1; padding:4px 6px; font-size:12px; border:1px solid #ccc; border-radius:3px;" placeholder="留空则直接推送到上方目录">
                <button type="button" id="offline115-clear-folder" style="padding:4px 8px; font-size:12px; cursor:pointer; background:#dc3545; color:#fff; border:none; border-radius:3px;">✕</button>
            </div>
        </div>
        <div>
            <div style="font-size:12px; color:#555; margin-bottom:4px;">离线链接（多条换行）</div>
            <div style="display:flex; gap:4px;">
                <textarea id="offline115-urls" rows="4" style="flex:1; padding:4px 6px; font-size:12px; border:1px solid #ccc; border-radius:3px; resize:vertical;" placeholder="magnet:?xt=urn:btih:...&#10;ed2k://|file|...">${STATE.offline115Urls.replace(/</g, '&lt;')}</textarea>
                <button type="button" id="offline115-clear-urls" style="padding:4px 8px; font-size:12px; cursor:pointer; background:#dc3545; color:#fff; border:none; border-radius:3px; align-self:flex-start;">✕</button>
            </div>
        </div>
        <button type="button" id="offline115-push" style="padding:8px 15px; background:#fd7e14; color:#fff; border:none; border-radius:5px; cursor:pointer; font-size:13px; font-weight:bold;">☁️ 推送到115</button>
        <button type="button" id="offline115-retry-rename" style="display:none; padding:8px 15px; background:#6f42c1; color:#fff; border:none; border-radius:5px; cursor:pointer; font-size:13px; font-weight:bold;">🔄 重试改名 (0)</button>
        <div id="offline115-log" style="font-size:11px; color:#666; max-height:120px; overflow-y:auto; white-space:pre-wrap;"></div>
        <div id="offline115-quota" style="font-size:11px; color:#888; text-align:center; padding-top:4px; border-top:1px dashed #eee;">配额加载中...</div>
    `;

    // 目录选择器模态框
    // 常用目录管理
    const renderFavorites = () => {
        const container = offline115Panel.querySelector('#offline115-favorites');
        const favs = STATE.offline115Favorites;
        if (!favs || favs.length === 0) {
            container.style.display = 'none';
            return;
        }
        const maxVisible = STATE.offline115FavMax || 5;
        const needScroll = favs.length > maxVisible;
        container.style.display = 'block';
        container.style.marginTop = '2px';
        container.style.border = '1px solid #e0e0e0';
        container.style.borderRadius = '3px';
        container.style.padding = '4px';
        container.style.background = '#fafafa';
        container.style.maxHeight = needScroll ? `${maxVisible * 28}px` : 'none';
        container.style.overflowY = needScroll ? 'auto' : 'visible';
        container.innerHTML = favs.map((f, i) => `
            <div style="display:flex; align-items:center; gap:4px; padding:2px 0; font-size:11px;">
                <input type="radio" name="offline115-fav" value="${f.cid}" ${f.cid === STATE.offline115Cid ? 'checked' : ''} style="cursor:pointer; margin:0;">
                <span style="flex:1; cursor:pointer; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;" title="CID: ${f.cid}">${f.name}</span>
                <button type="button" data-fav-up="${i}" style="font-size:10px; cursor:pointer; padding:0 4px; background:none; border:1px solid #ccc; border-radius:2px;" ${i === 0 ? 'disabled style="opacity:0.3;cursor:default;font-size:10px;padding:0 4px;background:none;border:1px solid #ccc;border-radius:2px;"' : ''}>▲</button>
                <button type="button" data-fav-down="${i}" style="font-size:10px; cursor:pointer; padding:0 4px; background:none; border:1px solid #ccc; border-radius:2px;" ${i === favs.length - 1 ? 'disabled style="opacity:0.3;cursor:default;font-size:10px;padding:0 4px;background:none;border:1px solid #ccc;border-radius:2px;"' : ''}>▼</button>
                <button type="button" data-fav-del="${i}" style="font-size:10px; cursor:pointer; padding:0 4px; background:none; border:1px solid #dc3545; color:#dc3545; border-radius:2px;">×</button>
            </div>
        `).join('');

        // 单选切换目录
        container.querySelectorAll('input[name="offline115-fav"]').forEach(radio => {
            radio.onchange = () => {
                const cid = radio.value;
                const fav = STATE.offline115Favorites.find(f => f.cid === cid);
                if (fav) {
                    STATE.offline115Cid = cid;
                    STATE.offline115CidName = fav.name;
                    saveState('offline_115_cid', cid);
                    saveState('offline_115_cid_name', fav.name);
                    document.getElementById('offline115-cid').value = cid;
                    document.getElementById('offline115-cid-display').innerText = fav.name;
                }
            };
        });

        // 删除
        container.querySelectorAll('[data-fav-del]').forEach(btn => {
            btn.onclick = () => {
                const idx = parseInt(btn.dataset.favDel);
                STATE.offline115Favorites.splice(idx, 1);
                saveState('offline_115_favorites', STATE.offline115Favorites);
                renderFavorites();
            };
        });

        // 上移
        container.querySelectorAll('[data-fav-up]').forEach(btn => {
            btn.onclick = () => {
                const idx = parseInt(btn.dataset.favUp);
                if (idx <= 0) return;
                const tmp = STATE.offline115Favorites[idx];
                STATE.offline115Favorites[idx] = STATE.offline115Favorites[idx - 1];
                STATE.offline115Favorites[idx - 1] = tmp;
                saveState('offline_115_favorites', STATE.offline115Favorites);
                renderFavorites();
            };
        });

        // 下移
        container.querySelectorAll('[data-fav-down]').forEach(btn => {
            btn.onclick = () => {
                const idx = parseInt(btn.dataset.favDown);
                if (idx >= STATE.offline115Favorites.length - 1) return;
                const tmp = STATE.offline115Favorites[idx];
                STATE.offline115Favorites[idx] = STATE.offline115Favorites[idx + 1];
                STATE.offline115Favorites[idx + 1] = tmp;
                saveState('offline_115_favorites', STATE.offline115Favorites);
                renderFavorites();
            };
        });
    };

    const addFavorite = (cid, name) => {
        if (STATE.offline115Favorites.some(f => f.cid === cid)) return false;
        STATE.offline115Favorites.push({ cid, name });
        saveState('offline_115_favorites', STATE.offline115Favorites);
        renderFavorites();
        return true;
    };

    const createFolderPicker = () => {
        const overlay = document.createElement('div');
        overlay.id = 'custom-115-folder-picker';
        overlay.style.display = 'none';
        overlay.innerHTML = `
            <div class="fp-box">
                <div class="fp-header"><span>选择保存目录</span><span class="fp-close">&times;</span></div>
                <div class="fp-breadcrumb" id="fp-breadcrumb"></div>
                <div class="fp-list" id="fp-list"><div style="padding:16px; color:#999; text-align:center;">加载中...</div></div>
                <div class="fp-footer">
                    <button type="button" id="fp-cancel" style="background:#6c757d; color:#fff;">取消</button>
                    <button type="button" id="fp-confirm" style="background:#28a745; color:#fff;">确定选择</button>
                </div>
            </div>
        `;
        document.body.appendChild(overlay);

        let fpCidStack = [{ cid: '0', name: '根目录' }];
        let fpSelectedCid = '0';
        let fpSelectedName = '根目录';

        const renderBreadcrumb = () => {
            const bc = overlay.querySelector('#fp-breadcrumb');
            bc.innerHTML = fpCidStack.map((item, i) =>
                i < fpCidStack.length - 1
                    ? `<span data-idx="${i}">${item.name} /</span>`
                    : `<span style="color:#333; cursor:default;">${item.name}</span>`
            ).join('');
            bc.querySelectorAll('span[data-idx]').forEach(s => {
                s.onclick = () => {
                    const idx = parseInt(s.dataset.idx);
                    fpCidStack = fpCidStack.slice(0, idx + 1);
                    loadFolders(fpCidStack[fpCidStack.length - 1].cid);
                };
            });
        };

        const loadFolders = async (cid) => {
            const list = overlay.querySelector('#fp-list');
            list.innerHTML = '<div style="padding:16px; color:#999; text-align:center;">加载中...</div>';
            try {
                const folders = await offline115ListFolders(cid);
                if (folders.length === 0) {
                    list.innerHTML = '<div style="padding:16px; color:#999; text-align:center;">此文件夹为空</div>';
                } else {
                    list.innerHTML = folders.map(f => {
                        const name = (f.n || f.name || '未命名').replace(/"/g, '&quot;');
                        const isFav = STATE.offline115Favorites.some(fav => fav.cid === f.cid);
                        return `<div class="fp-item" data-cid="${f.cid}" data-name="${name}">
                            <span style="flex:1;">📁 ${name}</span>
                            <button type="button" data-fav-add="${f.cid}" data-fav-name="${name}" title="${isFav ? '已收藏' : '添加到常用'}"
                                style="font-size:14px; cursor:pointer; padding:0 6px; background:none; border:none; ${isFav ? 'color:#ffc107;' : 'color:#ccc;'}">${isFav ? '★' : '☆'}</button>
                        </div>`;
                    }).join('');
                    list.querySelectorAll('.fp-item').forEach(item => {
                        item.onclick = (e) => {
                            if (e.target.tagName === 'BUTTON') return;
                            list.querySelectorAll('.fp-item').forEach(el => el.classList.remove('fp-selected'));
                            item.classList.add('fp-selected');
                            fpSelectedCid = item.dataset.cid;
                            fpSelectedName = item.dataset.name;
                        };
                        item.ondblclick = (e) => {
                            if (e.target.tagName === 'BUTTON') return;
                            const newCid = item.dataset.cid;
                            const newName = item.dataset.name;
                            fpCidStack.push({ cid: newCid, name: newName });
                            renderBreadcrumb();
                            loadFolders(newCid);
                        };
                    });
                    // 收藏按钮
                    list.querySelectorAll('[data-fav-add]').forEach(btn => {
                        btn.onclick = (e) => {
                            e.stopPropagation();
                            const cid = btn.dataset.favAdd;
                            const name = btn.dataset.favName;
                            const isFav = STATE.offline115Favorites.some(fav => fav.cid === cid);
                            if (isFav) {
                                STATE.offline115Favorites = STATE.offline115Favorites.filter(fav => fav.cid !== cid);
                                saveState('offline_115_favorites', STATE.offline115Favorites);
                                btn.innerText = '☆'; btn.style.color = '#ccc'; btn.title = '添加到常用';
                            } else {
                                addFavorite(cid, name);
                                    btn.innerText = '★'; btn.style.color = '#ffc107'; btn.title = '已收藏';
                            }
                        };
                    });
                }
            } catch (err) {
                list.innerHTML = `<div style="padding:16px; color:#dc3545; text-align:center;">加载失败: ${err.message}</div>`;
            }
        };

        renderBreadcrumb();
        loadFolders('0');

        overlay.querySelector('.fp-close').onclick = () => { overlay.style.display = 'none'; };
        overlay.querySelector('#fp-cancel').onclick = () => { overlay.style.display = 'none'; };
        overlay.onclick = (e) => { if (e.target === overlay) overlay.style.display = 'none'; };

        overlay.querySelector('#fp-confirm').onclick = () => {
            document.getElementById('offline115-cid').value = fpSelectedCid;
            document.getElementById('offline115-cid-display').innerText = fpSelectedName;
            STATE.offline115Cid = fpSelectedCid;
            STATE.offline115CidName = fpSelectedName;
            saveState('offline_115_cid', fpSelectedCid);
            saveState('offline_115_cid_name', fpSelectedName);
            overlay.style.display = 'none';
            renderFavorites();
        };

        return overlay;
    };

    let folderPicker = null;

    // 绑定事件
    offline115Panel.querySelector('#offline115-pick-folder').onclick = () => {
        if (!folderPicker) folderPicker = createFolderPicker();
        folderPicker.style.display = 'flex';
    };

    offline115Panel.querySelector('#offline115-cid-display').onclick = () => {
        if (!folderPicker) folderPicker = createFolderPicker();
        folderPicker.style.display = 'flex';
    };

    // 初始化常用目录
    renderFavorites();

    // 日志辅助函数（限制行数）
    // ⚠️ 旧写法是 `logEl.innerText += msg`，读一次 innerText（整个日志框的文本序列化 + 强制排版）、
    // 又读一次 split、再写回、再读 scrollHeight —— 一行日志 3~4 次强制重排。
    // 改名/推送时日志一多（目录新增、逐条改名）就是成百上千次，属于自己把自己拖死。
    // 改成自己维护一份文本缓冲，每次只写一次 textContent。
    const _panelLogBuf = new WeakMap();
    const logToPanel = (logEl, msg) => {
        // 面板日志同时弹成气泡：115 操作时面板往往是关着的，不弹出来用户根本看不到进度
        pushLogBubble(msg, 'panel');
        if (!logEl) return;
        let lines = _panelLogBuf.get(logEl);
        if (!lines) { lines = logEl.textContent ? logEl.textContent.split('\n') : []; _panelLogBuf.set(logEl, lines); }
        lines.push(String(msg));
        const maxLines = STATE.offline115LogMaxLines || 100;
        if (lines.length > maxLines) lines.splice(0, lines.length - maxLines);
        logEl.textContent = lines.join('\n');
        logEl.scrollTop = logEl.scrollHeight;
    };

    // 配额显示与更新
    const updateQuotaDisplay = async () => {
        const quotaEl = offline115Panel.querySelector('#offline115-quota');
        if (!quotaEl) return;
        quotaEl.innerText = '配额查询中...';
        const quota = await offline115GetQuota();
        if (quota) {
            quotaEl.innerText = `📊 配额：剩 ${quota.remain} / 总 ${quota.total} 个${quota.maxSize ? ' (容量 ' + quota.maxSize + 'GB)' : ''}`;
            quotaEl.style.color = quota.remain < 100 ? '#dc3545' : quota.remain < 500 ? '#ffc107' : '#888';
        } else {
            quotaEl.innerText = '📊 配额获取失败（请确认已登录115）';
            quotaEl.style.color = '#dc3545';
        }
    };
    updateQuotaDisplay();

    // 自动保存输入框内容（跨会话持久化）
    const newFolderInput = offline115Panel.querySelector('#offline115-newfolder');
    const urlsTextarea = offline115Panel.querySelector('#offline115-urls');

    // 使用 input 事件实时保存，防抖 500ms
    let saveTimer = null;
    const autoSaveInputs = () => {
        clearTimeout(saveTimer);
        saveTimer = setTimeout(() => {
            saveState('offline_115_new_folder', newFolderInput.value);
            saveState('offline_115_urls', urlsTextarea.value);
        }, 500);
    };
    newFolderInput.addEventListener('input', autoSaveInputs);
    urlsTextarea.addEventListener('input', autoSaveInputs);

    // 清除按钮
    offline115Panel.querySelector('#offline115-clear-folder').onclick = () => {
        newFolderInput.value = '';
        saveState('offline_115_new_folder', '');
    };
    offline115Panel.querySelector('#offline115-clear-urls').onclick = () => {
        urlsTextarea.value = '';
        saveState('offline_115_urls', '');
    };

    // 「🔄 重试改名」：把推送时没能定位到文件的改名任务再跑一遍（等 115 离线把文件落盘后）
    {
        const retryBtn = offline115Panel.querySelector('#offline115-retry-rename');
        if (retryBtn) retryBtn.onclick = async () => {
            if (_pendingRenames.length === 0) { offline115RefreshRetryBtn(); return; }
            const logEl = document.getElementById('offline115-log');
            const log = (m) => { if (logEl) { logEl.innerText += m + '\n'; logEl.scrollTop = logEl.scrollHeight; } pushLogBubble(m, 'panel'); };
            retryBtn.disabled = true;
            const batches = _pendingRenames.splice(0, _pendingRenames.length);
            let ok = 0, fail = 0;
            for (const b of batches) {
                const rr = await offline115RenamePushed(b.cid, b.entries, log, b.beforeFids) || { ok: 0, fail: b.entries.length };
                ok += rr.ok; fail += rr.fail;
                if (rr.unresolved && rr.unresolved.length > 0) {
                    _pendingRenames.push({ cid: b.cid, entries: rr.unresolved, beforeFids: b.beforeFids });
                }
            }
            retryBtn.disabled = false;
            offline115RefreshRetryBtn();
            if (ok > 0) showToast(`✅ 重试改名成功 ${ok} 项` + (fail ? `，仍失败 ${fail} 项` : ''), 'success');
            else showToast(`⚠️ 仍然没改上（${fail} 项）：115 可能还在解析，等一会儿再试`, 'error');
        };
        offline115RefreshRetryBtn();
    }

    offline115Panel.querySelector('#offline115-push').onclick = async () => {
        const cidInput = document.getElementById('offline115-cid').value.trim();
        const newFolder = document.getElementById('offline115-newfolder').value.trim();
        const urlsText = document.getElementById('offline115-urls').value.trim();
        const logEl = document.getElementById('offline115-log');
        const pushBtn = document.getElementById('offline115-push');

        if (!urlsText) { logToPanel(logEl, '⚠️ 请输入至少一条链接'); return; }

        const urls = urlsText.split('\n').map(u => u.trim()).filter(u => u.length > 0);
        if (urls.length === 0) { logToPanel(logEl, '⚠️ 请输入至少一条链接'); return; }

        pushBtn.disabled = true;
        pushBtn.innerText = '推送中...';
        logEl.innerText = '';

        let targetCid = cidInput || '0';

        // 如果指定了新文件夹名，先创建（已存在则查找其CID）
        if (newFolder) {
            logEl.innerText += `📁 正在创建文件夹「${newFolder}」...\n`;
            pushLogBubble(`📁 正在创建文件夹「${newFolder}」...\n`, 'panel');
            try {
                const createResp = await offline115CreateFolder(targetCid, newFolder);
                if (createResp.state && createResp.cid) {
                    targetCid = createResp.cid;
                    logEl.innerText += `✅ 文件夹创建成功 (CID: ${targetCid})\n`;
                    pushLogBubble(`✅ 文件夹创建成功 (CID: ${targetCid})\n`, 'panel');
                } else if (createResp.errno === 20004 || (createResp.error && createResp.error.includes('已存在'))) {
                    // 文件夹已存在，查找其CID
                    logEl.innerText += `ℹ️ 文件夹已存在，正在查找...\n`;
                    pushLogBubble(`ℹ️ 文件夹已存在，正在查找...\n`, 'panel');
                    const existingCid = await offline115FindFolder(targetCid, newFolder);
                    if (existingCid) {
                        targetCid = existingCid;
                        logEl.innerText += `✅ 找到已有文件夹 (CID: ${targetCid})\n`;
                        pushLogBubble(`✅ 找到已有文件夹 (CID: ${targetCid})\n`, 'panel');
                    } else {
                        logEl.innerText += `⚠️ 未找到同名文件夹，将推送到当前目录\n`;
                        pushLogBubble(`⚠️ 未找到同名文件夹，将推送到当前目录\n`, 'panel');
                    }
                } else {
                    logEl.innerText += `⚠️ 文件夹创建返回异常: ${JSON.stringify(createResp)}\n`;
                    pushLogBubble(`⚠️ 文件夹创建返回异常: ${JSON.stringify(createResp)}\n`, 'panel');
                }
            } catch (err) {
                logEl.innerText += `❌ 文件夹创建失败: ${err.message}\n`;
                pushLogBubble(`❌ 文件夹创建失败: ${err.message}\n`, 'panel');
            }
        }

        // 逐条推送
        let success = 0, fail = 0;
        for (let i = 0; i < urls.length; i++) {
            const url = urls[i];
            const short = url.length > 60 ? url.substring(0, 60) + '...' : url;
            logEl.innerText += `[${i + 1}/${urls.length}] 推送: ${short}\n`;
            pushLogBubble(`[${i + 1}/${urls.length}] 推送: ${short}\n`, 'panel');
            try {
                const resp = await offline115AddTask(url, targetCid);
                if (resp.state === true || resp.state === 'true') {
                    logEl.innerText += `  ✅ 成功\n`;
                    pushLogBubble(`  ✅ 成功\n`, 'panel');
                    success++;
                } else if (resp.error_code === 10008) {
                    logEl.innerText += `  ⚠️ 任务已存在\n`;
                    pushLogBubble(`  ⚠️ 任务已存在\n`, 'panel');
                    success++;
                } else {
                    logEl.innerText += `  ❌ 失败: ${resp.error_msg || JSON.stringify(resp)}\n`;
                    pushLogBubble(`  ❌ 失败: ${resp.error_msg || JSON.stringify(resp)}\n`, 'panel');
                    fail++;
                }
            } catch (err) {
                logEl.innerText += `  ❌ 错误: ${err.message}\n`;
                pushLogBubble(`  ❌ 错误: ${err.message}\n`, 'panel');
                fail++;
            }
            logEl.scrollTop = logEl.scrollHeight;
        }

        logEl.innerText += `\n🎉 推送完成：${success} 成功，${fail} 失败`;
        pushLogBubble(`\n🎉 推送完成：${success} 成功，${fail} 失败`, 'panel');
        pushBtn.disabled = false;
        pushBtn.innerText = '☁️ 推送到115';

        // 推送完成后清空链接（不保留新建文件夹名）
        urlsTextarea.value = '';
        saveState('offline_115_urls', '');
        newFolderInput.value = '';
        saveState('offline_115_new_folder', '');
        updateQuotaDisplay();

        // 压缩包自动解压
        // TODO: 解压和重命名待修复后启用
        // await offline115ExtractArchives(urls, targetCid, (msg) => { logEl.innerText += msg + '\n'; logEl.scrollTop = logEl.scrollHeight; });
        // await offline115AutoRename(targetCid, (msg) => { logEl.innerText += msg + '\n'; logEl.scrollTop = logEl.scrollHeight; });
    };

    // ================= GitHub Gist 云备份 =================
    const gistApi = (method, path, body) => new Promise((resolve, reject) => {
        if (!STATE.gistToken) { reject(new Error('请先设置 GitHub Token')); return; }
        const opts = {
            method, url: 'https://api.github.com' + path,
            headers: {
                'Authorization': 'Bearer ' + STATE.gistToken,
                'Accept': 'application/vnd.github+json'
            },
            timeout: 60000,
            onload: (r) => {
                console.log('[gistApi] ' + method + ' ' + path + ' -> HTTP ' + r.status + ' (' + (r.responseText ? r.responseText.length : 0) + ' bytes)');
                if (r.status >= 200 && r.status < 300) {
                    try { resolve(JSON.parse(r.responseText)); } catch(e) { resolve(r.responseText); }
                } else if (r.status === 401) {
                    reject(new Error('Token 无效或已过期'));
                } else if (r.status === 404) {
                    reject(new Error('Gist 不存在或已被删除'));
                } else if (r.status === 403) {
                    reject(new Error('API 限流，请稍后再试'));
                } else {
                    try {
                        const err = JSON.parse(r.responseText);
                        reject(new Error(err.message || 'HTTP ' + r.status));
                    } catch(e) {
                        // responseText 可能是 HTML，提取有意义的部分
                        const raw = r.responseText || '';
                        // 先尝试从 HTML 中提取 title
                        const titleMatch = raw.match(/<title>([^<]+)<\/title>/);
                        const clean = titleMatch ? titleMatch[1] : raw.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim().slice(0, 120);
                        reject(new Error('HTTP ' + r.status + (clean ? ': ' + clean : ' (请求格式可能有误，body=' + (opts.data ? opts.data.length : 0) + ' bytes)')));
                    }
                }
            },
            onerror: (err) => { console.error('[gistApi] 网络错误:', method, path, err); reject(new Error('网络错误，请检查网络连接')); },
            ontimeout: () => { console.error('[gistApi] 超时:', method, path); reject(new Error('请求超时（60s），请检查网络或尝试刷新页面后重试')); }
        };
        if (body) {
            opts.data = JSON.stringify(body);
            // 必须手动设置 Content-Type: application/json，否则 TM 会默认 application/x-www-form-urlencoded
            opts.headers['Content-Type'] = 'application/json; charset=utf-8';
        }
        console.log('[gistApi] 发送', method, path, body ? '(' + JSON.stringify(body).length + ' bytes body)' : '');
        GM_xmlhttpRequest(opts);
    });

    // 辅助：搜索用户的 Gist 列表，找到包含指定文件名的 Gist ID
    const gistFindByFilename = async (filename) => {
        let page = 1;
        while (page <= 5) { // 最多搜索5页
            const gists = await gistApi('GET', `/gists?per_page=100&page=${page}`);
            if (!Array.isArray(gists) || gists.length === 0) break;
            for (const g of gists) {
                if (g.files && g.files[filename]) return g.id;
            }
            if (gists.length < 100) break;
            page++;
        }
        return null;
    };

    // 统一 Gist 更新：构建所有文件并从本地状态一次 PATCH，无需预先 GET
    // fileNames: 可选，指定本次要更新的文件名列表（PATCH 时只更新这些文件，避免覆盖无关数据）
    //            不传或传空数组则更新全部文件；POST 创建时始终包含全部文件
    const gistSyncAll = async (label, silent, fileNames) => {
        // 1) 构建所有文件内容（注意：大数组不放入 script-settings.json，避免超 1MB 限制）
        const buildAllFiles = () => {
            const files = {};
            // hidden-tids.json
            const htData = { version: 1, exportedAt: new Date().toISOString(), count: STATE.hiddenTids.length, records: STATE.hiddenTids };
            files['hidden-tids.json'] = { content: JSON.stringify(htData) };
            // bookmarks.json
            const bmData = { version: 1, exportedAt: new Date().toISOString(), count: STATE.bookmarks.length, records: STATE.bookmarks };
            files['bookmarks.json'] = { content: JSON.stringify(bmData) };
            // script-settings.json（排除大数组，它们已在各自文件中）
            const settings = {};
            const _largeKeys = ['threadCache', 'isLoadingNextPage', 'nextPageUrl', 'panelMinimized',
                'gistToken', 'gistId', 'bookmarks', 'bookmarksGistBackupEnabled', 'bookmarksPanelActiveTab',
                'hiddenTids', 'blocked', 'blockedUsers', 'highlighted', 'readLinks',
                'offline115Favorites', 'offline115RenameRules'];
            for (const [k, v] of Object.entries(STATE)) {
                if (_largeKeys.includes(k)) continue;
                settings[k] = v;
            }
            const ssData = { version: 1, exportedAt: new Date().toISOString(), settings };
            files['script-settings.json'] = { content: JSON.stringify(ssData) };
            return files;
        };

        const ts = new Date().toISOString().slice(0, 19);
        const allFiles = buildAllFiles();

        if (STATE.gistId) {
            // PATCH 时只更新指定的文件，防止覆盖其他类型的云数据
            // 例如：收藏夹备份只更新 bookmarks.json，不影响 hidden-tids.json
            const patchFiles = (fileNames && fileNames.length > 0)
                ? Object.fromEntries(Object.entries(allFiles).filter(([k]) => fileNames.includes(k)))
                : allFiles;

            // 尝试直接 PATCH 更新（一次请求，无需预先 GET）
            const t = label ? showPersistentToast('☁️ 正在更新 Gist (' + STATE.gistId.slice(0, 8) + ')...', 'info') : null;
            try {
                await gistApi('PATCH', '/gists/' + STATE.gistId, {
                    description: '论坛脚本备份（更新于 ' + ts + '）',
                    files: patchFiles
                });
                if (t) { t.querySelector('.pt-msg').textContent = label; t.style.background = '#52c41a'; }
                return;
            } catch (patchErr) {
                console.warn('[gistSyncAll] PATCH 失败:', patchErr.message);
                const isDeleted = patchErr.message.includes('不存在') || patchErr.message.includes('404');
                if (isDeleted) {
                    STATE.gistId = '';
                    saveState('custom_gist_id', '');
                    if (t) t.querySelector('.pt-msg').textContent = '⚠️ Gist 已被删除，正在重建...';
                } else {
                    // 超时等网络问题 → 直接报错，不创建新 Gist（避免重复）
                    if (t) { t.querySelector('.pt-msg').textContent = '❌ 更新超时：' + patchErr.message; t.style.background = '#dc3545'; }
                    throw patchErr;
                }
            }
        }

        // 2) 无 gistId 或已被删除 → 创建新 Gist（始终包含全部文件）
        try {
            const result = await gistApi('POST', '/gists', {
                description: '论坛脚本备份',
                public: false,
                files: allFiles
            });
            STATE.gistId = result.id;
            saveState('custom_gist_id', STATE.gistId);
            if (!silent) showPersistentToast('✅ ☁️ 已创建 Gist（' + STATE.gistId.slice(0, 8) + '...）' + (label ? ' — ' + label : ''), 'success');
        } catch (createErr) {
            throw new Error('创建 Gist 失败: ' + createErr.message);
        }
    };

    // 备份到 Gist（隐藏记录）
    const gistBackup = async () => {
        if (!STATE.gistToken) { showPersistentToast('请先在设置中填写 GitHub Token', 'error'); return; }
        try {
            await gistSyncAll('✅ ☁️ 已更新 Gist（' + STATE.hiddenTids.length + ' 条记录）', false, ['hidden-tids.json']);
        } catch (e) {
            showPersistentToast('❌ ☁️ Gist 备份失败: ' + e.message, 'error');
        }
    };

    // 从 Gist 还原隐藏记录
    const gistRestore = async () => {
        if (!STATE.gistToken) { showPersistentToast('请先设置 Token', 'error'); return; }
        try {
            let gistId = STATE.gistId;
            if (!gistId) {
                showPersistentToast('🔍 正在搜索备份 Gist...', 'info');
                gistId = await gistFindByFilename('hidden-tids.json');
                if (!gistId) { showPersistentToast('未找到已有备份 Gist，请先在设置中填入 Gist ID 或执行一次备份', 'error'); return; }
                STATE.gistId = gistId;
                saveState('custom_gist_id', gistId);
            }
            const gist = await gistApi('GET', '/gists/' + gistId);
            const file = gist.files && gist.files['hidden-tids.json'];
            if (!file || !file.content) { showPersistentToast('Gist 中未找到备份文件', 'error'); return; }
            const data = JSON.parse(file.content);
            if (!data.records || !Array.isArray(data.records)) { showPersistentToast('备份数据格式无效', 'error'); return; }
            if (!confirm(`即将从 Gist 还原 ${data.records.length} 条记录（合并到现有 ${STATE.hiddenTids.length} 条），确定继续？`)) return;

            let added = 0;
            const now = Date.now();
            for (const entry of data.records) {
                const tid = Array.isArray(entry) ? entry[0] : entry;
                const ts = (Array.isArray(entry) && entry[1]) ? entry[1] : now;
                const key = 'tid=' + tid;
                if (!HIDDEN_TID_SET.has(key)) {
                    HIDDEN_TID_SET.add(key);
                    STATE.hiddenTids.push([tid, ts]);
                    added++;
                }
            }
            saveState('custom_hidden_tids', STATE.hiddenTids);
            updateHiddenTidsTitle();
            reapplyFilters();
            showPersistentToast('📥 已从 Gist 还原 ' + added + ' 条记录（跳过 ' + (data.records.length - added) + ' 条重复）', 'success');
        } catch (e) {
            showPersistentToast('❌ Gist 还原失败: ' + e.message, 'error');
        }
    };

    // 备份脚本设置到 Gist
    const gistBackupSettings = async () => {
        if (!STATE.gistToken) { showPersistentToast('请先设置 Token', 'error'); return; }
        try {
            await gistSyncAll('✅ ☁️ 已备份脚本设置到 Gist', false, ['script-settings.json']);
        } catch (e) {
            showPersistentToast('❌ ☁️ 设置备份失败: ' + e.message, 'error');
        }
    };

    // 从 Gist 还原脚本设置
    const gistRestoreSettings = async () => {
        if (!STATE.gistToken) { showPersistentToast('请先设置 Token', 'error'); return; }
        try {
            let gistId = STATE.gistId;
            if (!gistId) {
                showPersistentToast('🔍 正在搜索备份 Gist...', 'info');
                gistId = await gistFindByFilename('script-settings.json') || await gistFindByFilename('hidden-tids.json');
                if (!gistId) { showPersistentToast('未找到已有备份 Gist', 'error'); return; }
                STATE.gistId = gistId;
                saveState('custom_gist_id', gistId);
            }
            const gist = await gistApi('GET', '/gists/' + gistId);
            const file = gist.files && gist.files['script-settings.json'];
            if (!file || !file.content) { showPersistentToast('Gist 中未找到设置备份文件', 'error'); return; }
            const data = JSON.parse(file.content);
            if (!data.settings) { showPersistentToast('设置备份数据格式无效', 'error'); return; }
            if (!confirm('即将从 Gist 还原脚本设置，确定继续？')) return;

            const ignoreKeys = ['threadCache', 'isLoadingNextPage', 'nextPageUrl', 'panelMinimized', 'gistToken', 'gistId', 'bookmarks', 'bookmarksGistBackupEnabled', 'bookmarksPanelActiveTab'];
            for (const [k, v] of Object.entries(data.settings)) {
                if (ignoreKeys.includes(k)) continue;
                STATE[k] = v;
                saveState(convertStateKey(k), v);
            }
            showPersistentToast('📥 已从 Gist 还原脚本设置，刷新后生效', 'success');
        } catch (e) {
            showPersistentToast('❌ 设置还原失败: ' + e.message, 'error');
        }
    };

    // 反向映射 STATE key 到 GM_setValue key
    const convertStateKey = (k) => {
        const map = {
            blocked: 'custom_blocked_keywords', blockedUsers: 'custom_blocked_users',
            highlighted: 'custom_highlight_keywords', readLinks: 'custom_read_links',
            autoLoadNextPage: 'custom_auto_load', autoExtractOnLoad: 'custom_auto_extract',
            imageCount: 'custom_image_count', imageSize: 'custom_image_size',
            imageDisplayMode: 'custom_image_display_mode',
            buttonStyle: 'custom_button_style',
            scrollBallEnabled: 'custom_scroll_ball_enabled',
            scrollJumpAmount: 'custom_scroll_jump_amount',
            scrollJumpMode: 'custom_scroll_jump_mode',
            scrollJumpMouseHold: 'custom_scroll_jump_mouse_hold',
            scrollJumpMouseSpeed: 'custom_scroll_jump_mouse_speed',
            scrollJumpMouseInterval: 'custom_scroll_jump_mouse_interval',
            concurrentEnabled: 'custom_concurrent_enabled', concurrentCount: 'custom_concurrent_count',
            concurrentDelay: 'custom_concurrent_delay',
            attachLimit: 'custom_attach_limit', netDebug: 'custom_net_debug',
            searchShowImage: 'custom_search_show_image',
            offline115Cid: 'offline_115_cid', offline115CidName: 'offline_115_cid_name',
            offline115AutoOpen: 'offline_115_auto_open', offline115Favorites: 'offline_115_favorites',
            offline115FavMax: 'offline_115_fav_max', lightboxCenterRatio: 'custom_lightbox_center',
            offline115NewFolder: 'offline_115_new_folder', offline115Urls: 'offline_115_urls',
            offline115RenameRules: 'offline_115_rename_rules', offline115LogMaxLines: 'offline_115_log_max',
            quickReplyText: 'custom_quick_reply_text', resetWidth: 'custom_reset_width',
            resetWidthPx: 'custom_reset_width_px', hiddenTids: 'custom_hidden_tids',
            hiddenTidsMaxDays: 'custom_hidden_tids_max_days', panelStartMinimized: 'custom_panel_start_minimized',
            bulkLoadPageCount: 'custom_bulk_load_count', autoBulkLoadOnPageLoad: 'custom_auto_bulk_load',
            gistToken: 'custom_gist_token', gistId: 'custom_gist_id',
            gistBackupEnabled: 'custom_gist_backup_enabled',
            bookmarks: 'custom_bookmarks',
            bookmarksGistBackupEnabled: 'custom_bookmarks_gist_backup',
            bookmarksPanelActiveTab: 'custom_bookmarks_active_tab',
            scrollBallX: 'custom_scroll_ball_x', scrollBallY: 'custom_scroll_ball_y',
            scrollSpeed1: 'custom_scroll_speed_1', scrollSpeed2: 'custom_scroll_speed_2',
            scrollSpeed3: 'custom_scroll_speed_3', scrollMaxSpeed: 'custom_scroll_max_speed',
            scrollSensitivity: 'custom_scroll_sensitivity',
            dashboardX: 'custom_dashboard_x', dashboardY: 'custom_dashboard_y',
            dashboardW: 'custom_dashboard_w', dashboardH: 'custom_dashboard_h',
            dashboardPosition: 'custom_dashboard_position', panelPosition: 'custom_panel_position'
        };
        return map[k] || ('custom_' + k);
    };

    // ================= 书签 Gist 云备份/还原 =================
    const gistBookmarksBackup = async (silent) => {
        if (!STATE.gistToken) { if (!silent) showPersistentToast('请先在设置中填写 GitHub Token', 'error'); return; }
        try {
            await gistSyncAll(silent ? null : '✅ ☁️ 已备份收藏夹到 Gist（' + STATE.bookmarks.length + ' 条）', silent, ['bookmarks.json']);
        } catch (e) {
            if (!silent) showPersistentToast('❌ ☁️ 收藏夹备份失败: ' + e.message, 'error');
        }
    };

    const gistBookmarksRestore = async () => {
        if (!STATE.gistToken) { showPersistentToast('请先设置 Token', 'error'); return; }
        try {
            let gistId = STATE.gistId;
            if (!gistId) {
                showPersistentToast('🔍 正在搜索备份 Gist...', 'info');
                gistId = await gistFindByFilename('bookmarks.json') || await gistFindByFilename('hidden-tids.json');
                if (!gistId) { showPersistentToast('未找到已有备份 Gist，请先在设置中填入 Gist ID 或执行一次备份', 'error'); return; }
                STATE.gistId = gistId;
                saveState('custom_gist_id', gistId);
            }
            const gist = await gistApi('GET', '/gists/' + gistId);
            const file = gist.files && gist.files['bookmarks.json'];
            if (!file || !file.content) { showPersistentToast('Gist 中未找到收藏夹备份文件', 'error'); return; }
            const data = JSON.parse(file.content);
            if (!data.records || !Array.isArray(data.records)) { showPersistentToast('备份数据格式无效', 'error'); return; }
            const cloudCount = data.records.length;
            const localCount = STATE.bookmarks.length;
            let confirmMsg = `即将从 Gist 还原 ${cloudCount} 条收藏记录`;
            if (localCount > 0) {
                confirmMsg += `（现有本地 ${localCount} 条）`;
                if (cloudCount < localCount) {
                    confirmMsg += `\n\n⚠️ 云备份比本地少 ${localCount - cloudCount} 条！\n可能云备份不完整（被其他设备的自动备份覆盖）。\n只有云端存在的记录会被合并，本地多余的不会被删除。`;
                }
            }
            confirmMsg += '\n\n建议还原前先用"💾 本地备份"按钮备份当前数据。\n\n确定继续？';
            if (!confirm(confirmMsg)) return;

            let added = 0, updated = 0;
            for (const entry of data.records) {
                if (!entry.tid) continue;
                const existing = STATE.bookmarks.find(b => b.tid === entry.tid);
                if (existing) {
                    existing.type = entry.type || 'important';
                    existing.title = entry.title || existing.title;
                    existing.url = entry.url || existing.url;
                    existing.addedAt = entry.addedAt || existing.addedAt;
                    updated++;
                } else {
                    STATE.bookmarks.push({
                        tid: entry.tid,
                        title: entry.title || '',
                        url: entry.url || '',
                        type: entry.type || 'important',
                        addedAt: entry.addedAt || Date.now()
                    });
                    added++;
                }
            }
            STATE.bookmarks.sort((a, b) => b.addedAt - a.addedAt);
            saveState('custom_bookmarks', STATE.bookmarks);
            buildBookmarksPanel();
            if (isOnListPage()) updateListBmBtns();
            showPersistentToast('📥 已从 Gist 还原：新增 ' + added + ' 条，更新 ' + updated + ' 条（跳过 ' + (data.records.length - added - updated) + ' 条）', 'success');
        } catch (e) {
            showPersistentToast('❌ 收藏夹还原失败: ' + e.message, 'error');
        }
    };

    // 测试 Token 有效性
    const gistTestToken = async () => {
        if (!STATE.gistToken) { showPersistentToast('请先填写 Token', 'error'); return; }
        try {
            const user = await gistApi('GET', '/user');
            showPersistentToast('✅ Token 有效，用户: ' + user.login, 'success');
        } catch (e) {
            showPersistentToast('❌ Token 无效: ' + e.message, 'error');
        }
    };

    btnGroup.appendChild(btnToggleSet);

    // 一键备份按钮（小号，放在设置按钮下方）
    const btnBackupRow = document.createElement('div');
    btnBackupRow.style.cssText = 'display:flex; gap:6px;';
    const makeSmallBtn = (text, bg, onClick) => {
        const b = document.createElement('button');
        b.innerText = text;
        b.style.cssText = `flex:1; padding:5px 4px; background:${bg}; color:#fff; border:none; border-radius:4px; cursor:pointer; font-size:11px; font-weight:bold;`;
        b.onclick = onClick;
        return b;
    };
    btnBackupRow.appendChild(makeSmallBtn('☁️ 备份收藏', '#17a2b8', () => {
        if (!STATE.gistToken) { showToast('请先在设置中配置 GitHub Token', 'error'); return; }
        gistBookmarksBackup(false);
    }));
    btnBackupRow.appendChild(makeSmallBtn('☁️ 备份隐藏', '#6f42c1', () => {
        if (!STATE.gistToken) { showToast('请先在设置中配置 GitHub Token', 'error'); return; }
        gistBackup();
    }));
    btnGroup.appendChild(btnBackupRow);

    btnGroup.appendChild(btnSelectAll);

    // 一次性加载多页按钮
    const btnBulkLoad = createBtn('📄 一次性加载' + STATE.bulkLoadPageCount + '页（自动提取）', '#e67e22');
    btnBulkLoad.onclick = async () => {
        if (STATE.isLoadingNextPage) {
            showToast('正在加载中，请稍候...', 'info');
            return;
        }
        btnBulkLoad.innerText = '⏳ 加载中...';
        btnBulkLoad.disabled = true;
        await bulkLoadPages(STATE.bulkLoadPageCount);
        btnBulkLoad.innerText = '📄 一次性加载' + STATE.bulkLoadPageCount + '页（自动提取）';
        btnBulkLoad.disabled = false;
    };
    btnGroup.appendChild(btnBulkLoad);

    btnGroup.appendChild(btnExtract);
    btnGroup.appendChild(btnOpen);

    const btnOffline115 = createBtn('☁️ 115 离线下载', '#fd7e14');
    btnOffline115.onclick = () => showDashboard('offline115');
    btnGroup.appendChild(btnOffline115);

    // 永久隐藏帖子 —— 共用记录函数（二次扫描，防无缝翻页并发插入）
    const _recordCurrentPageTidsRaw = async () => {
        const now = Date.now();
        const collectTids = () => {
            const items = [];
            document.querySelectorAll('tbody[id^="normalthread_"]').forEach(tbody => {
                const link = findTitleLink(tbody);
                if (link) {
                    const tid = tidFromHref(link.href);
                    if (tid) items.push({ tid: tid, key: 'tid=' + tid });
                }
            });
            return items;
        };

        // 第一次扫描
        const pass1 = collectTids();
        const pass1Added = [];
        for (const item of pass1) {
            if (!HIDDEN_TID_SET.has(item.key)) {
                HIDDEN_TID_SET.add(item.key);
                STATE.hiddenTids.push([item.tid, now]);
                pass1Added.push(item);
            }
        }

        // 等待 300ms，捕获无缝翻页可能刚好完成的并发插入
        await new Promise(r => setTimeout(r, 300));

        // 第二次扫描：只处理第一次没扫到的新增节点
        const pass2 = collectTids();
        const pass2Added = [];
        for (const item of pass2) {
            if (!HIDDEN_TID_SET.has(item.key)) {
                HIDDEN_TID_SET.add(item.key);
                STATE.hiddenTids.push([item.tid, now]);
                pass2Added.push(item);
            }
        }

        // 写入前先把存储里的最新记录合并进来。
        // 多标签页时本页内存里的 STATE.hiddenTids 可能是旧的，直接覆盖会把别的标签页
        // 刚记下的帖子整批冲掉（表现就是"我明明记过，过一会儿又全露出来了"）。
        try {
            const latest = GM_getValue('custom_hidden_tids', []);
            if (Array.isArray(latest)) {
                latest.forEach(raw => {
                    const e = parseHiddenEntry(raw, now);
                    if (!e) return;
                    const key = 'tid=' + e[0];
                    if (!HIDDEN_TID_SET.has(key)) {
                        HIDDEN_TID_SET.add(key);
                        STATE.hiddenTids.push(e);
                    }
                });
            }
        } catch (e) {}

        saveState('custom_hidden_tids', STATE.hiddenTids);

        // 回读校验：Tampermonkey 存储写失败时不会抛错（配额/同步冲突时是静默的），
        // 只有回读才知道到底存进去没有
        let storeLen = -1;
        try {
            const back = GM_getValue('custom_hidden_tids', []);
            storeLen = Array.isArray(back) ? back.length : -1;
        } catch (e) {}
        if (storeLen >= 0 && storeLen !== STATE.hiddenTids.length) {
            showPersistentToast('⚠️ 隐藏记录写入异常：内存 ' + STATE.hiddenTids.length +
                ' 条，存储里只有 ' + storeLen + ' 条。可能被其它标签页或浏览器同步覆盖了。', 'error');
        }

        // 执行过滤
        let hiddenCount = 0, visibleCount = 0;
        document.querySelectorAll('tbody[id^="normalthread_"]').forEach(tbody => {
            tbody.classList.remove('custom-hidden');
            const link = findTitleLink(tbody);
            if (link) {
                const _tid = tidFromHref(link.href);
                if (_tid && HIDDEN_TID_SET.has('tid=' + _tid)) {
                    tbody.classList.add('custom-hidden');
                    const cb = tbody.querySelector('.custom-thread-checkbox');
                    if (cb) cb.checked = false;
                    hiddenCount++;
                } else {
                    visibleCount++;
                }
            }
        });
        // 补充关键词/用户屏蔽过滤
        reapplyFilters();

        const totalAdded = pass1Added.length + pass2Added.length;

        // GitHub Gist 自动备份
        if (totalAdded > 0 && STATE.gistBackupEnabled && STATE.gistToken) {
            setTimeout(() => gistBackup(), 2000);
        }

        return {
            scanned: pass1.length,
            added: totalAdded,
            pass1Added: pass1Added.length,
            pass2Added: pass2Added.length,
            hidden: hiddenCount,
            visible: visibleCount,
            beforeTotal: STATE.hiddenTids.length - totalAdded,
            afterTotal: STATE.hiddenTids.length
        };
    };
    const recordCurrentPageTids = async () => {
        const _sp = _spanStart('recordCurrentPageTids(记录当前页)');
        try { return await _recordCurrentPageTidsRaw(); } finally { _spanEnd(_sp); }
    };

    const btnHideTidsRecord = createBtn('📝 记录当前页所有帖子', '#fd7e14');
    btnHideTidsRecord.onclick = async () => {
        const stats = await recordCurrentPageTids();
        const msgs = [
            `📊 扫描 ${stats.scanned} 条帖子`,
            `🆕 新增记录 ${stats.added} 条`,
            stats.pass2Added > 0 ? `⚠️ 第二轮捕获 ${stats.pass2Added} 条（无缝翻页并发）` : '',
            `👁️ 隐藏 ${stats.hidden} 条，可见 ${stats.visible} 条`,
        ].filter(Boolean);
        showToast(msgs.join(' | '), 'info');
    };
    btnGroup.appendChild(btnHideTidsRecord);

    // 解除隐藏：临时显示当前页面帖子（刷新后恢复隐藏）
    const unhideCurrentPageTids = () => {
        let shown = 0;
        document.querySelectorAll('tbody[id^="normalthread_"]').forEach(tbody => {
            const link = findTitleLink(tbody);
            if (link) {
                const _tid = tidFromHref(link.href);
                if (_tid) {
                    const key = 'tid=' + _tid;
                    if (HIDDEN_TID_SET.has(key)) {
                        STATE.tempUnhiddenSet.add(key);
                        shown++;
                    }
                }
            }
        });
        if (shown === 0) { showToast('当前页没有已隐藏的帖子', 'info'); return shown; }
        // 移除当前页所有帖子的隐藏状态（仅视觉上，不修改存储）
        document.querySelectorAll('tbody[id^="normalthread_"].custom-hidden').forEach(tbody => {
            tbody.classList.remove('custom-hidden');
        });
        reapplyFilters();
        showToast(`🔓 已临时显示当前页 ${shown} 条帖子（刷新页面后恢复隐藏）`, 'info');
        return shown;
    };

    const btnUnhideTids = createBtn('🔓 临时显示隐藏帖子', '#17a2b8');
    btnUnhideTids.title = '仅当前会话临时显示，刷新页面后恢复隐藏';
    btnUnhideTids.onclick = () => { unhideCurrentPageTids(); };
    btnGroup.appendChild(btnUnhideTids);

    const btnBookmarks = createBtn('📑 收藏夹', '#6f42c1');
    btnBookmarks.onclick = () => showDashboard('bookmarks');
    btnGroup.appendChild(btnBookmarks);

    // 拦截跳转：跳转前提示记录当前页帖子
    // 覆盖三种"离开当前列表"的入口：分页 / 下一页按钮 / 排行榜切换（tag 与时间范围）
    let _pageNavBusy = false;
    document.addEventListener('click', async (e) => {
        if (_pageNavBusy) return;
        const pgLink = e.target.closest('.pg a[href]');
        const autopbn = e.target.closest('#autopbn');
        // 排行榜：ul.tb.cl 是「回复/查看/分享/收藏/热度排行」，p#before 是「本周/本月/今日/全部」。
        // 这两处都是普通 <a> 跳转，不经过分页逻辑，所以之前切榜时当前页一条都不会被记录
        const rankTab = e.target.closest('ul.tb.cl a[href*="mod=ranklist"]');
        const rankRange = e.target.closest('p#before a[href*="mod=ranklist"]');
        const rankLink = rankTab || rankRange;
        if (!pgLink && !autopbn && !rankLink) return;
        // 排除当前页指示器（strong 标签）
        if (!pgLink && e.target.closest('strong')) return;
        // 排除排行榜里"当前选中项"（li.a / a.a），它指向的就是本页，点了也是原地刷新
        if (rankLink) {
            if (rankLink.closest('li') && rankLink.closest('li').classList.contains('a')) return;
            if (rankLink.classList.contains('a')) return;
            try {
                const u = new URL(rankLink.href, location.href);
                const cur = new URL(location.href);
                if (u.pathname === cur.pathname && u.search === cur.search) return;
            } catch (err) {}
        }

        // 统计当前页未记录的可见帖子
        let unrecorded = 0;
        document.querySelectorAll('tbody[id^="normalthread_"]:not(.custom-hidden)').forEach(tbody => {
            const link = findTitleLink(tbody);
            if (link) {
                const _tid = tidFromHref(link.href);
                if (_tid && !HIDDEN_TID_SET.has('tid=' + _tid)) {
                    unrecorded++;
                }
            }
        });
        if (unrecorded === 0) return;

        e.preventDefault();
        e.stopPropagation();

        const destUrl = pgLink ? pgLink.href : (rankLink ? rankLink.href : '');
        // 提示里说清楚要跳到哪儿，避免用户以为是"同一个排行榜刷新"
        const navLabel = rankTab
            ? '切换到「' + (rankTab.innerText || '').trim() + '」前'
            : (rankRange ? '切换到「' + (rankRange.innerText || '').trim() + '」时间范围前' : '跳转前');

        if (confirm(`⚠️ 当前页有 ${unrecorded} 条帖子未记录，${navLabel}是否记录？\n\n"确定" = 自动记录并跳转\n"取消" = 不记录直接跳转`)) {
            const stats = await recordCurrentPageTids();
            const msgs = [
                `📊 扫描 ${stats.scanned} 条，新增 ${stats.added} 条`,
                stats.pass2Added > 0 ? `⚠️ 第二轮捕获 ${stats.pass2Added} 条` : '',
                `👁️ 隐藏 ${stats.hidden} 条`,
            ].filter(Boolean);
            showToast(msgs.join(' | '), 'info');
        }

        _pageNavBusy = true;
        if (destUrl && !destUrl.startsWith('javascript:')) {
            window.location.href = destUrl;
        } else if (autopbn) {
            const rel = autopbn.getAttribute('rel') || '';
            if (rel) window.location.href = rel;
        }
    }, true);


    // ================= 收藏夹管理面板 =================
    const bookmarksPanel = document.createElement('div');
    bookmarksPanel.style.cssText = 'display:none; flex-direction:column; gap:8px; background:white; padding:15px; border:1px solid #ccc; border-radius:5px; box-shadow:0 4px 6px rgba(0,0,0,0.1); width:340px; max-height:70vh;';

    const buildBookmarksPanel = () => {
        const activeTab = STATE.bookmarksPanelActiveTab || 'important';
        const filtered = STATE.bookmarks.filter(b => b.type === activeTab);
        // 按日期分组（最新在前）
        const groups = {};
        filtered.forEach(b => {
            const day = new Date(b.addedAt).toISOString().slice(0, 10); // YYYY-MM-DD
            if (!groups[day]) groups[day] = [];
            groups[day].push(b);
        });
        const sortedDays = Object.keys(groups).sort((a, b) => b.localeCompare(a)); // 最新日期在前

        bookmarksPanel.innerHTML = `
            <div style="font-weight:bold; font-size:14px; color:#333; border-bottom:1px dashed #ccc; padding-bottom:8px; display:flex; align-items:center; justify-content:space-between;">
                <span>📑 收藏夹（共 ${STATE.bookmarks.length} 条）</span>
                <span id="bm-panel-close" style="cursor:pointer; font-size:18px; color:#999; line-height:1;" title="关闭">×</span>
            </div>
            <div style="display:flex; gap:6px;">
                <button type="button" id="bm-tab-important" style="flex:1; padding:6px; font-size:12px; cursor:pointer; border:none; border-radius:4px; font-weight:bold; color:#fff; background:${activeTab === 'important' ? '#dc3545' : '#e9ecef'}; color:${activeTab === 'important' ? '#fff' : '#333'};">⭐ 重要（${STATE.bookmarks.filter(b => b.type === 'important').length}）</button>
                <button type="button" id="bm-tab-normal" style="flex:1; padding:6px; font-size:12px; cursor:pointer; border:none; border-radius:4px; font-weight:bold; color:#fff; background:${activeTab === 'normal' ? '#007bff' : '#e9ecef'}; color:${activeTab === 'normal' ? '#fff' : '#333'};">📌 一般（${STATE.bookmarks.filter(b => b.type === 'normal').length}）</button>
            </div>
            <div style="display:flex; gap:4px; align-items:center; font-size:11px; color:#888;">
                <span>☁️ 云备份：</span>
                <button type="button" id="bm-gist-backup" style="padding:2px 8px; font-size:11px; cursor:pointer; background:#fd7e14; color:#fff; border:none; border-radius:3px;">备份</button>
                <button type="button" id="bm-gist-restore" style="padding:2px 8px; font-size:11px; cursor:pointer; background:#6f42c1; color:#fff; border:none; border-radius:3px;">还原</button>
                <label style="margin-left:6px; display:flex; align-items:center; gap:2px; cursor:pointer;">
                    <input type="checkbox" id="bm-gist-auto" ${STATE.bookmarksGistBackupEnabled ? 'checked' : ''} style="width:12px; height:12px; cursor:pointer;"> 自动备份
                </label>
            </div>
            <div style="display:flex; gap:4px; align-items:center; font-size:11px; color:#888;">
                <span>💾 本地：</span>
                <button type="button" id="bm-local-backup" style="padding:2px 8px; font-size:11px; cursor:pointer; background:#17a2b8; color:#fff; border:none; border-radius:3px;">备份</button>
                <button type="button" id="bm-local-restore" style="padding:2px 8px; font-size:11px; cursor:pointer; background:#6c757d; color:#fff; border:none; border-radius:3px;">还原</button>
            </div>
            <div id="bm-list-area" style="flex:1; overflow-y:auto; min-height:60px; max-height:350px; font-size:12px;">
                ${sortedDays.length === 0 ? '<div style="text-align:center; color:#999; padding:20px;">暂无收藏</div>' : ''}
            </div>
            <div id="bm-footer" style="display:${sortedDays.length > 0 ? 'flex' : 'none'}; align-items:center; justify-content:space-between; border-top:1px solid #eee; padding-top:6px; font-size:11px;">
                <span>${filtered.length} 条收藏</span>
                <div style="display:flex; gap:4px;">
                    <button type="button" id="bm-open-selected" style="padding:2px 8px; font-size:11px; cursor:pointer; background:#28a745; color:#fff; border:none; border-radius:3px;">📂 打开选中</button>
                    <button type="button" id="bm-del-selected" style="padding:2px 8px; font-size:11px; cursor:pointer; background:#dc3545; color:#fff; border:none; border-radius:3px;">🗑 删除选中</button>
                </div>
            </div>
        `;

        // 绑定事件
        bookmarksPanel.querySelector('#bm-panel-close').onclick = () => { if (_dashboardDB) _dashboardDB.style.display = 'none'; };

        // Tab 切换
        bookmarksPanel.querySelector('#bm-tab-important').onclick = () => {
            STATE.bookmarksPanelActiveTab = 'important';
            saveState('custom_bookmarks_active_tab', 'important');
            buildBookmarksPanel();
        };
        bookmarksPanel.querySelector('#bm-tab-normal').onclick = () => {
            STATE.bookmarksPanelActiveTab = 'normal';
            saveState('custom_bookmarks_active_tab', 'normal');
            buildBookmarksPanel();
        };

        // 云备份事件
        bookmarksPanel.querySelector('#bm-gist-backup').onclick = () => gistBookmarksBackup(false);
        bookmarksPanel.querySelector('#bm-gist-restore').onclick = () => gistBookmarksRestore();
        bookmarksPanel.querySelector('#bm-gist-auto').onchange = (e) => {
            STATE.bookmarksGistBackupEnabled = e.target.checked;
            saveState('custom_bookmarks_gist_backup', e.target.checked);
            if (e.target.checked && STATE.gistToken && STATE.bookmarks.length > 0) {
                setTimeout(() => gistBookmarksBackup(true), 1000);
            }
        };

        // 本地备份收藏夹
        bookmarksPanel.querySelector('#bm-local-backup').onclick = () => {
            if (STATE.bookmarks.length === 0) { showToast('没有可备份的收藏', 'error'); return; }
            const data = {
                version: 1,
                exportedAt: new Date().toISOString(),
                count: STATE.bookmarks.length,
                records: STATE.bookmarks
            };
            const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            const ts = new Date().toISOString().slice(0, 10);
            a.download = `bookmarks-backup-${ts}.json`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
            showToast(`💾 已备份 ${STATE.bookmarks.length} 条收藏`, 'success');
        };

        // 本地还原收藏夹（合并模式）
        bookmarksPanel.querySelector('#bm-local-restore').onclick = () => {
            const input = document.createElement('input');
            input.type = 'file';
            input.accept = '.json';
            input.style.display = 'none';
            input.onchange = () => {
                const file = input.files[0];
                if (!file) return;
                const reader = new FileReader();
                reader.onload = (ev) => {
                    try {
                        const data = JSON.parse(ev.target.result);
                        if (!data.records || !Array.isArray(data.records)) {
                            showToast('备份文件格式无效', 'error');
                            return;
                        }
                        const count = data.count || data.records.length;
                        let newCount = 0, updateCount = 0;
                        for (const entry of data.records) {
                            if (!entry.tid) continue;
                            const existing = STATE.bookmarks.find(b => b.tid === entry.tid);
                            if (existing) {
                                existing.type = entry.type || existing.type || 'important';
                                existing.title = entry.title || existing.title;
                                existing.url = entry.url || existing.url;
                                existing.addedAt = entry.addedAt || existing.addedAt;
                                updateCount++;
                            } else {
                                STATE.bookmarks.push({
                                    tid: entry.tid,
                                    title: entry.title || '',
                                    url: entry.url || '',
                                    type: entry.type || 'important',
                                    addedAt: entry.addedAt || Date.now()
                                });
                                newCount++;
                            }
                        }
                        STATE.bookmarks.sort((a, b) => b.addedAt - a.addedAt);
                        saveState('custom_bookmarks', STATE.bookmarks);
                        buildBookmarksPanel();
                        if (isOnListPage()) updateListBmBtns();
                        const msg = `📥 已还原：新增 ${newCount} 条，更新 ${updateCount} 条` + (count - newCount - updateCount > 0 ? `（跳过 ${count - newCount - updateCount} 条无效）` : '');
                        showToast(msg, 'success');
                        // 自动云端备份
                        if (STATE.bookmarksGistBackupEnabled && STATE.gistToken && (newCount > 0 || updateCount > 0)) {
                            setTimeout(() => gistBookmarksBackup(true), 1000);
                        }
                    } catch (err) {
                        showToast(`还原失败: ${err.message}`, 'error');
                    }
                };
                reader.readAsText(file);
                input.remove();
            };
            document.body.appendChild(input);
            input.click();
        };

        // 渲染日期分组列表
        const listArea = bookmarksPanel.querySelector('#bm-list-area');
        if (sortedDays.length > 0) {
            sortedDays.forEach(day => {
                const dayItems = groups[day];
                // 日期分组标题
                const dayHeader = document.createElement('div');
                dayHeader.style.cssText = 'display:flex; align-items:center; justify-content:space-between; padding:6px 0; margin-top:6px; border-bottom:1px solid #eee;';
                dayHeader.innerHTML = `<span style="font-weight:bold; color:#555;">📅 ${day}（${dayItems.length}条）</span>`;
                const dayBtnRow = document.createElement('span');
                dayBtnRow.style.cssText = 'display:flex; gap:4px;';
                const daySelAll = document.createElement('button');
                daySelAll.type = 'button'; daySelAll.innerText = '全选';
                daySelAll.style.cssText = 'font-size:10px; cursor:pointer; padding:1px 6px; background:#6c757d; color:#fff; border:none; border-radius:2px;';
                daySelAll.onclick = () => {
                    const cbs = listArea.querySelectorAll(`input[data-day="${day}"]`);
                    const allChecked = [...cbs].every(cb => cb.checked);
                    cbs.forEach(cb => { cb.checked = !allChecked; });
                };
                dayBtnRow.appendChild(daySelAll);
                const dayDelAll = document.createElement('button');
                dayDelAll.type = 'button'; dayDelAll.innerText = '删除全部';
                dayDelAll.style.cssText = 'font-size:10px; cursor:pointer; padding:1px 6px; background:#dc3545; color:#fff; border:none; border-radius:2px;';
                dayDelAll.onclick = () => {
                    if (!confirm(`确定删除 ${day} 的全部 ${dayItems.length} 条收藏？`)) return;
                    dayItems.forEach(b => {
                        removeBookmarkWithoutGist(b.tid);
                    });
                    if (STATE.bookmarksGistBackupEnabled && STATE.gistToken) {
                        setTimeout(() => gistBookmarksBackup(true), 1000);
                    }
                    buildBookmarksPanel();
                    if (isOnListPage()) updateListBmBtns();
                    showToast(`已删除 ${day} 的 ${dayItems.length} 条收藏`, 'success');
                };
                dayBtnRow.appendChild(dayDelAll);
                dayHeader.appendChild(dayBtnRow);
                listArea.appendChild(dayHeader);

                // 每个收藏项
                dayItems.sort((a, b) => b.addedAt - a.addedAt); // 同天内最新在前
                dayItems.forEach(b => {
                    const item = document.createElement('div');
                    item.style.cssText = 'display:flex; align-items:center; gap:4px; padding:3px 0; border-bottom:1px solid #f5f5f5;';
                    const cb = document.createElement('input');
                    cb.type = 'checkbox';
                    cb.value = b.tid;
                    cb.dataset.day = day;
                    cb.style.cssText = 'width:13px; height:13px; cursor:pointer; margin:0; flex-shrink:0;';
                    item.appendChild(cb);
                    const titleLink = document.createElement('a');
                    titleLink.href = b.url;
                    titleLink.innerText = b.title || b.url;
                    titleLink.style.cssText = 'flex:1; font-size:11px; color:#007bff; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; text-decoration:none;';
                    titleLink.target = '_blank';
                    titleLink.onclick = (e) => { e.stopPropagation(); };
                    item.appendChild(titleLink);
                    const timeSpan = document.createElement('span');
                    timeSpan.style.cssText = 'font-size:10px; color:#999; white-space:nowrap; flex-shrink:0;';
                    const t = new Date(b.addedAt);
                    timeSpan.innerText = t.getHours().toString().padStart(2, '0') + ':' + t.getMinutes().toString().padStart(2, '0');
                    item.appendChild(timeSpan);
                    const delBtn = document.createElement('button');
                    delBtn.type = 'button'; delBtn.innerText = '×';
                    delBtn.style.cssText = 'font-size:12px; cursor:pointer; padding:0 4px; background:none; border:1px solid #dc3545; color:#dc3545; border-radius:2px; flex-shrink:0; line-height:1;';
                    delBtn.title = '删除';
                    delBtn.onclick = () => {
                        removeBookmark(b.tid);
                        buildBookmarksPanel();
                        if (isOnListPage()) updateListBmBtns();
                        showToast('已删除收藏', 'info');
                    };
                    item.appendChild(delBtn);
                    listArea.appendChild(item);
                });
            });
        }

        // 底部全选 / 删除选中
        const footerSelAll = bookmarksPanel.querySelector('#bm-footer');
        if (footerSelAll) {
            // 全局全选
            const selectAllCb = document.createElement('input');
            selectAllCb.type = 'checkbox';
            selectAllCb.style.cssText = 'width:13px; height:13px; cursor:pointer; margin:0 4px 0 0;';
            selectAllCb.onchange = () => {
                listArea.querySelectorAll('input[type="checkbox"]').forEach(cb2 => { cb2.checked = selectAllCb.checked; });
            };
            footerSelAll.querySelector('span').prepend(selectAllCb);

            footerSelAll.querySelector('#bm-open-selected').onclick = () => {
                const checkedCbs = listArea.querySelectorAll('input[type="checkbox"]:checked');
                if (checkedCbs.length === 0) { showToast('请先勾选收藏', 'error'); return; }
                checkedCbs.forEach(cb2 => {
                    const bm = STATE.bookmarks.find(b => b.tid === cb2.value);
                    if (bm) GM_openInTab(bm.url, { active: false, insert: true });
                });
                showToast(`已打开 ${checkedCbs.length} 个帖子`, 'success');
            };
            footerSelAll.querySelector('#bm-del-selected').onclick = () => {
                const checkedCbs = listArea.querySelectorAll('input[type="checkbox"]:checked');
                if (checkedCbs.length === 0) { showToast('请先勾选收藏', 'error'); return; }
                if (!confirm(`确定删除选中的 ${checkedCbs.length} 条收藏？`)) return;
                checkedCbs.forEach(cb2 => { removeBookmarkWithoutGist(cb2.value); });
                if (STATE.bookmarksGistBackupEnabled && STATE.gistToken) {
                    setTimeout(() => gistBookmarksBackup(true), 1000);
                }
                buildBookmarksPanel();
                if (isOnListPage()) updateListBmBtns();
                showToast(`已删除 ${checkedCbs.length} 条收藏`, 'success');
            };
        }
    };

    // 不带 Gist 备份的删除（批量删除时用，最后统一备份）
    const removeBookmarkWithoutGist = (tid) => {
        STATE.bookmarks = STATE.bookmarks.filter(b => b.tid !== tid);
        saveState('custom_bookmarks', STATE.bookmarks);
    };

    // 判断是否在列表页
    const isOnListPage = () => !!document.querySelector('tbody[id^="normalthread_"]');

    // 更新列表页收藏按钮状态（删除/添加收藏后刷新星标透明度）
    const updateListBmBtns = () => {
        const inactiveOpacity = '0.5';
        document.querySelectorAll('tbody[id^="normalthread_"]').forEach(tbody => {
            const link = findTitleLink(tbody);
            if (!link) return;
            const tid = tidFromHref(link.href);
            if (!tid) return;
            const curType = getBookmarkType(tid);
            // 收藏按钮可能挂在吸顶区（.custom-card-head）里，也可能在提取区
            tbody.querySelectorAll('button[data-bm-type]').forEach(btn => {
                btn.style.opacity = btn.dataset.bmType === curType ? '1' : inactiveOpacity;
            });
        });
    };

    buildBookmarksPanel();

    panel.appendChild(settingsPanel);
    panel.appendChild(offline115Panel);
    panel.appendChild(bookmarksPanel);
    panel.appendChild(btnGroup);
    // 面板溢出时滚动
    panel.style.maxHeight = 'calc(100vh - 100px)';
    panel.style.overflowY = 'auto';
    document.body.appendChild(panel);

    // ================= Dashboard 居中面板 =================
    let _activeDashboardTab = 'bookmarks';
    let _dashboardDB = null;
    let _dashboardTabBtns = {};
    let _dashboardPanes = {};

    const switchDashboardTab = (name) => {
        _activeDashboardTab = name;
        const db = _dashboardDB;
        if (!db) return;
        Object.keys(_dashboardTabBtns).forEach(k => {
            _dashboardTabBtns[k].style.color = k === name ? '#007bff' : '#666';
            _dashboardTabBtns[k].style.borderBottomColor = k === name ? '#007bff' : 'transparent';
        });
        Object.keys(_dashboardPanes).forEach(k => {
            _dashboardPanes[k].style.display = k === name ? '' : 'none';
        });
        // 懒渲染
        if (name === 'bookmarks' && !_dashboardPanes.bookmarks.hasChildNodes()) renderBookmarksPane(_dashboardPanes.bookmarks);
        if (name === 'settings' && !_dashboardPanes.settings.hasChildNodes()) renderSettingsPane(_dashboardPanes.settings);
        if (name === 'offline115' && !_dashboardPanes.offline115.hasChildNodes()) render115Pane(_dashboardPanes.offline115);
    };

    const showDashboard = (tabName) => {
        const db = _dashboardDB;
        if (!db) { createDashboard(); return; }
        const wasVisible = db.style.display === 'flex';
        // 同一按钮再次点击 = 关闭面板
        if (wasVisible && tabName && _activeDashboardTab === tabName) {
            db.style.display = 'none';
            return;
        }
        if (tabName) _activeDashboardTab = tabName;
        db.style.display = 'flex';
        switchDashboardTab(_activeDashboardTab);
    };

    // ---- 收藏夹 Pane ----
    const renderBookmarksPane = (pane) => {
        pane.appendChild(bookmarksPanel);
        bookmarksPanel.style.display = '';
        bookmarksPanel.style.width = '100%';
        bookmarksPanel.style.maxHeight = 'none';
        bookmarksPanel.style.border = 'none';
        bookmarksPanel.style.boxShadow = 'none';
        bookmarksPanel.style.padding = '0';
        buildBookmarksPanel();
    };

    // ---- 设置 Pane ----
    const renderSettingsPane = (pane) => {
        pane.appendChild(settingsPanel);
        settingsPanel.style.display = '';
        settingsPanel.style.width = '100%';
        settingsPanel.style.border = 'none';
        settingsPanel.style.boxShadow = 'none';
        settingsPanel.style.padding = '0';
        settingsPanel.style.gap = '6px';
    };

    // ---- 115 Pane ----
    const render115Pane = (pane) => {
        pane.style.cssText = 'display:flex;gap:12px;';
        const leftCol = document.createElement('div');
        leftCol.style.cssText = 'flex:1;min-width:0;';
        const rightCol = document.createElement('div');
        rightCol.style.cssText = 'width:240px;flex-shrink:0;display:flex;flex-direction:column;gap:8px;';
        while (offline115Panel.children.length > 0) {
            const child = offline115Panel.children[0];
            if (child.id === 'offline115-log' || child.id === 'offline115-quota') {
                rightCol.appendChild(child);
            } else {
                leftCol.appendChild(child);
            }
        }
        const logEl = rightCol.querySelector('#offline115-log');
        if (logEl) { logEl.style.maxHeight = '300px'; logEl.style.flex = '1'; }
        const quotaEl = rightCol.querySelector('#offline115-quota');
        if (quotaEl) quotaEl.style.borderTop = 'none';
        pane.appendChild(leftCol);
        pane.appendChild(rightCol);
        offline115Panel.style.display = '';
        offline115Panel.style.width = '100%';
        offline115Panel.style.border = 'none';
        offline115Panel.style.boxShadow = 'none';
        offline115Panel.style.padding = '0';
    };

    const createDashboard = () => {
        const db = document.createElement('div');
        db.id = 'custom-dashboard';
        _dashboardDB = db;
        const w = STATE.dashboardW || 750;
        const h = STATE.dashboardH || 520;
        db.style.cssText = `position:fixed;z-index:250000;width:${w}px;height:${h}px;background:#fff;border-radius:8px;box-shadow:0 8px 40px rgba(0,0,0,0.25);display:none;flex-direction:column;min-width:420px;min-height:320px;`;
        // 根据预设位置或拖拽坐标定位
        const pos = STATE.dashboardPosition || 'center';
        const applyDashboardPos = (p) => {
            db.style.transform = ''; db.style.left = ''; db.style.right = ''; db.style.top = ''; db.style.bottom = '';
            switch (p) {
                case 'bottom-right':
                    db.style.right = '50px'; db.style.bottom = '50px'; break;
                case 'top-left':
                    db.style.left = '50px'; db.style.top = '50px'; break;
                case 'center':
                default:
                    db.style.left = '50%'; db.style.top = '50%';
                    db.style.transform = 'translate(-50%, -50%)'; break;
            }
        };
        applyDashboardPos(pos);

        // 标题栏（拖拽把手）
        const titleBar = document.createElement('div');
        titleBar.style.cssText = 'flex-shrink:0;display:flex;align-items:center;justify-content:space-between;padding:8px 14px;background:#f0f2f5;border-radius:8px 8px 0 0;cursor:move;user-select:none;border-bottom:1px solid #e0e0e0;';
        const titleText = document.createElement('span');
        titleText.style.cssText = 'font-size:13px;font-weight:bold;color:#333;';
        titleText.innerText = '📋 论坛小脚本控制台';
        titleBar.appendChild(titleText);
        const closeBtn = document.createElement('span');
        closeBtn.style.cssText = 'cursor:pointer;font-size:18px;color:#999;line-height:1;padding:0 4px;';
        closeBtn.innerText = '×';
        closeBtn.title = '关闭';
        closeBtn.onclick = () => { db.style.display = 'none'; };
        titleBar.appendChild(closeBtn);
        db.appendChild(titleBar);

        // Tab 栏
        const tabBar = document.createElement('div');
        tabBar.style.cssText = 'flex-shrink:0;display:flex;gap:0;background:#fafafa;border-bottom:2px solid #e0e0e0;';
        const tabs = [
            { id: 'bookmarks', label: '📑 收藏夹' },
            { id: 'settings', label: '⚙️ 设置' },
            { id: 'offline115', label: '☁️ 115 离线' }
        ];
        _dashboardTabBtns = {};
        tabs.forEach(t => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.style.cssText = 'flex:1;padding:8px 0;font-size:13px;font-weight:bold;cursor:pointer;border:none;background:transparent;color:#666;border-bottom:2px solid transparent;margin-bottom:-2px;transition:all 0.15s;';
            btn.innerText = t.label;
            btn.onclick = () => { _activeDashboardTab = t.id; switchDashboardTab(t.id); };
            _dashboardTabBtns[t.id] = btn;
            tabBar.appendChild(btn);
        });
        db.appendChild(tabBar);

        // 内容区
        const contentArea = document.createElement('div');
        contentArea.style.cssText = 'flex:1;overflow-y:auto;padding:12px 16px;min-height:0;';
        db.appendChild(contentArea);

        _dashboardPanes = {};
        ['bookmarks', 'settings', 'offline115'].forEach(id => {
            const pane = document.createElement('div');
            pane.id = 'db-pane-' + id;
            pane.style.cssText = 'display:none;';
            contentArea.appendChild(pane);
            _dashboardPanes[id] = pane;
        });

        // 拖拽
        let dragInfo = null;
        titleBar.onmousedown = (e) => {
            if (e.target === closeBtn) return;
            dragInfo = { sx: e.clientX, sy: e.clientY, l: db.offsetLeft, t: db.offsetTop };
            db.style.transform = '';
            db.style.left = dragInfo.l + 'px';
            db.style.top = dragInfo.t + 'px';
            e.preventDefault();
        };
        document.addEventListener('mousemove', (e) => {
            if (!dragInfo) return;
            const nl = Math.max(0, Math.min(window.innerWidth - 100, dragInfo.l + (e.clientX - dragInfo.sx)));
            const nt = Math.max(0, Math.min(window.innerHeight - 40, dragInfo.t + (e.clientY - dragInfo.sy)));
            db.style.left = nl + 'px'; db.style.top = nt + 'px';
        });
        document.addEventListener('mouseup', () => {
            if (!dragInfo) return;
            STATE.dashboardX = db.offsetLeft; STATE.dashboardY = db.offsetTop;
            saveState('custom_dashboard_x', STATE.dashboardX); saveState('custom_dashboard_y', STATE.dashboardY);
            dragInfo = null;
        });

        // 右下角缩放把手
        const resizeHandle = document.createElement('div');
        resizeHandle.style.cssText = 'position:absolute;right:0;bottom:0;width:16px;height:16px;cursor:nwse-resize;background:linear-gradient(135deg,transparent 50%,#ccc 50%,#ccc 60%,transparent 60%,transparent 70%,#ccc 70%,#ccc 80%,transparent 80%);';
        resizeHandle.title = '拖拽调整大小';
        db.appendChild(resizeHandle);
        let resizeInfo = null;
        resizeHandle.onmousedown = (e) => {
            resizeInfo = { sx: e.clientX, sy: e.clientY, w: db.offsetWidth, h: db.offsetHeight };
            e.preventDefault(); e.stopPropagation();
        };
        document.addEventListener('mousemove', (e) => {
            if (!resizeInfo) return;
            db.style.width = Math.max(420, resizeInfo.w + (e.clientX - resizeInfo.sx)) + 'px';
            db.style.height = Math.max(320, resizeInfo.h + (e.clientY - resizeInfo.sy)) + 'px';
        });
        document.addEventListener('mouseup', () => {
            if (!resizeInfo) return;
            STATE.dashboardW = db.offsetWidth; STATE.dashboardH = db.offsetHeight;
            saveState('custom_dashboard_w', STATE.dashboardW); saveState('custom_dashboard_h', STATE.dashboardH);
            resizeInfo = null;
        });

        document.body.appendChild(db);
        switchDashboardTab(_activeDashboardTab);
        db.style.display = 'flex';
    };
    const BALL_SIZE = 66;
    const BALL_GAP = 8;
    const BALL_CSS = (bottom, bg) =>
        `position:fixed; bottom:${bottom}px; right:50px; z-index:100000; width:${BALL_SIZE}px; height:${BALL_SIZE}px; background:${bg}; color:#fff; border-radius:50%; display:none; align-items:center; justify-content:center; cursor:pointer; font-size:24px; font-weight:bold; box-shadow:0 4px 16px rgba(0,0,0,0.3); user-select:none;`;

    // 齿轮小球（展开面板）
    const minimizeBall = document.createElement('div');
    minimizeBall.style.cssText = BALL_CSS(50, '#007bff');
    minimizeBall.innerText = '⚙';
    minimizeBall.title = '展开面板';
    minimizeBall.onclick = () => {
        panel.style.display = ''; minimizeBall.style.display = 'none'; unhideMiniBall.style.display = 'none'; login115Ball.style.display = 'none'; recordMiniBall.style.display = 'none'; bookmarkStarBall.style.display = 'none'; bookmarkNormalBall.style.display = 'none'; extractBall.style.display = 'none';
        minimizeBtn.style.display = 'flex';
        STATE.panelMinimized = false;
    };
    document.body.appendChild(minimizeBall);

    // 解除隐藏小球（位于展开按钮正上方）
    const unhideMiniBall = document.createElement('div');
    unhideMiniBall.style.cssText = BALL_CSS(50 + BALL_SIZE + BALL_GAP, '#17a2b8');
    unhideMiniBall.innerText = '🔓';
    unhideMiniBall.title = '临时显示当前页隐藏帖子（刷新后恢复）';
    unhideMiniBall.onclick = (e) => {
        e.stopPropagation();
        unhideCurrentPageTids();
    };
    document.body.appendChild(unhideMiniBall);

    // 115网盘登录小球（竖排第3位）
    const login115Ball = document.createElement('div');
    login115Ball.style.cssText = BALL_CSS(50 + 2 * (BALL_SIZE + BALL_GAP), '#21b553');
    login115Ball.innerText = '🔗';
    login115Ball.title = '打开115网盘登录';
    login115Ball.onclick = (e) => {
        e.stopPropagation();
        GM_openInTab('https://115.com/', { active: true });
    };
    document.body.appendChild(login115Ball);

    // 记录小球（竖排第4位）
    const recordMiniBall = document.createElement('div');
    recordMiniBall.style.cssText = BALL_CSS(50 + 3 * (BALL_SIZE + BALL_GAP), '#fd7e14');
    recordMiniBall.innerText = '📝';
    recordMiniBall.title = '记录当前页所有帖子';
    recordMiniBall.onclick = async (e) => {
        e.stopPropagation();
        const stats = await recordCurrentPageTids();
        if (stats.added > 0) {
            const msgs = [
                `📊 扫描 ${stats.scanned} 条，新增 ${stats.added} 条`,
                stats.pass2Added > 0 ? `⚠️ 第二轮捕获 ${stats.pass2Added} 条` : '',
                `👁️ 隐藏 ${stats.hidden} 条`,
            ].filter(Boolean);
            showToast(msgs.join(' | '), 'info');
        } else {
            showToast(`📊 扫描 ${stats.scanned} 条，无新帖需要记录`, 'info');
        }
    };
    document.body.appendChild(recordMiniBall);

    // 收藏为重要帖子小球（竖排第5位，详情页才显示）
    const bookmarkStarBall = document.createElement('div');
    bookmarkStarBall.style.cssText = BALL_CSS(50 + 4 * (BALL_SIZE + BALL_GAP), '#dc3545');
    bookmarkStarBall.innerText = '⭐';
    bookmarkStarBall.title = '收藏为重要帖子（点击切换）';
    document.body.appendChild(bookmarkStarBall);

    // 收藏为一般帖子小球（竖排第6位，详情页才显示）
    const bookmarkNormalBall = document.createElement('div');
    bookmarkNormalBall.style.cssText = BALL_CSS(50 + 5 * (BALL_SIZE + BALL_GAP), '#007bff');
    bookmarkNormalBall.innerText = '📌';
    bookmarkNormalBall.title = '收藏为一般帖子（点击切换）';
    document.body.appendChild(bookmarkNormalBall);

    // 一键云备份小球（竖排第7位，始终显示）
    const backupBall = document.createElement('div');
    backupBall.style.cssText = BALL_CSS(50 + 6 * (BALL_SIZE + BALL_GAP), '#6f42c1');
    backupBall.innerText = '☁️';
    backupBall.title = '一键云备份收藏夹和隐藏记录';
    backupBall.style.display = 'flex';
    backupBall.onclick = async (e) => {
        e.stopPropagation();
        if (!STATE.gistToken) { showToast('请先在设置中配置 GitHub Token', 'error'); return; }
        try { await gistBookmarksBackup(true); await gistBackup(); showToast('✅ ☁️ 收藏夹 + 隐藏记录已备份', 'success'); }
        catch (err) { showToast('❌ 备份失败: ' + err.message, 'error'); }
    };
    document.body.appendChild(backupBall);

    // 打开设置小球（竖排第8位，始终显示）
    const settingsBall = document.createElement('div');
    settingsBall.style.cssText = BALL_CSS(50 + 7 * (BALL_SIZE + BALL_GAP), '#17a2b8');
    settingsBall.innerText = '⚙';
    settingsBall.title = '打开论坛小脚本控制台';
    settingsBall.style.display = 'flex';
    settingsBall.onclick = (e) => {
        e.stopPropagation();
        showDashboard('settings');
    };
    document.body.appendChild(settingsBall);

    // 资源提取小球 + 弹窗（竖排第9位，详情页才显示）
    const extractBall = document.createElement('div');
    extractBall.style.cssText = BALL_CSS(50 + 8 * (BALL_SIZE + BALL_GAP), '#ffc107');
    extractBall.innerText = '📦';
    extractBall.title = '帖子资源提取';
    const extractPopup = document.createElement('div');
    extractPopup.style.cssText = 'display:none; position:fixed; z-index:100001; background:#fff; border:1px solid #ccc; border-radius:8px; box-shadow:0 4px 20px rgba(0,0,0,0.2); padding:12px; max-width:420px; max-height:500px; overflow-y:auto;';
    extractBall.onclick = (e) => {
        e.stopPropagation();
        if (extractPopup.style.display === 'block') { extractPopup.style.display = 'none'; return; }
        const br = extractBall.getBoundingClientRect();
        extractPopup.style.bottom = (window.innerHeight - br.top + 8) + 'px';
        extractPopup.style.right = (window.innerWidth - br.right + 4) + 'px';
        extractPopup.style.display = 'block';
    };
    document.body.appendChild(extractBall);
    document.body.appendChild(extractPopup);
    document.addEventListener('click', (e) => { if (!extractBall.contains(e.target) && !extractPopup.contains(e.target)) extractPopup.style.display = 'none'; });

    // ================= 滚动小球 =================
    const SCROLL_BALL = (() => {
        const b = document.createElement('div');
        const SIZE = 88;
        const cx = STATE.scrollBallX, cy = STATE.scrollBallY;
        const defX = window.innerWidth - 180, defY = window.innerHeight / 2 - SIZE / 2;
        b.style.cssText = `position:fixed;z-index:150000;width:${SIZE}px;height:${SIZE}px;border-radius:50%;background:rgba(0,123,255,0.82);color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;box-shadow:0 6px 20px rgba(0,0,0,0.3);user-select:none;left:${cx != null ? cx : defX}px;top:${cy != null ? cy : defY}px;cursor:grab;transition:background 0.2s;`;
        b.title = '向下拖=滚动 | 左滑锁定 | 右滑取消 | 按住上沿拖=移动';
        // 列表页或详情页，页面可滚动就显示
        if (document.body.scrollHeight > window.innerHeight * 1.2) { b.style.display = 'flex'; }
        else { b.style.display = 'none'; }

        let _mode = 'idle'; // idle | dragging | locked
        let _speed = 0, _dir = 1; // px/frame, 1=down -1=up
        let _raf = null;
        let _drag = null; // { ox, oy, sx, sy, type:'scroll'|'move' }

        const _updateDisplay = () => {
            if (_mode === 'idle') {
                b.innerHTML = '<span style="font-size:22px">⏬</span><span style="font-size:10px;opacity:0.7">拖拽</span>';
                b.style.background = 'rgba(0,123,255,0.82)';
            } else if (_mode === 'dragging') {
                const spd = Math.round(_speed);
                b.innerHTML = `<span style="font-size:20px;font-weight:bold">${spd}px</span><span style="font-size:12px">${_dir > 0 ? '↓' : '↑'}</span>`;
                b.style.background = 'rgba(253,126,20,0.9)';
            } else if (_mode === 'locked') {
                const spd = Math.round(_speed);
                b.innerHTML = `<span style="font-size:18px;font-weight:bold">${spd}px</span><span style="font-size:10px">🔒 ${_dir > 0 ? '↓' : '↑'}</span>`;
                b.style.background = 'rgba(220,53,69,0.9)';
            }
        };

        const _doScroll = () => {
            if (_mode === 'dragging' || _mode === 'locked') {
                window.scrollBy(0, _speed * _dir / 60);
                _raf = requestAnimationFrame(_doScroll);
            }
        };

        const _startRaf = () => { if (!_raf) _raf = requestAnimationFrame(_doScroll); };
        const _stopRaf = () => { if (_raf) { cancelAnimationFrame(_raf); _raf = null; } };

        const _onDown = (e) => {
            e.preventDefault();
            const rect = b.getBoundingClientRect();
            const relX = e.clientX - rect.left, relY = e.clientY - rect.top;
            _drag = {
                ox: e.clientX, oy: e.clientY,
                // 用 rect 里的位置，避免再读 offsetLeft/offsetTop 触发一次强制布局
                sx: Math.round(rect.left), sy: Math.round(rect.top),
                type: relY < 30 ? 'move' : 'scroll',
                dir: 0, dist: 0
            };
            if (_drag.type === 'move') { b.style.cursor = 'move'; }
            else { b.style.cursor = 'grabbing'; _startRaf(); }
            if (_mode === 'locked') {
                _mode = 'idle'; _speed = 0; _stopRaf(); _updateDisplay(); return;
            }
            _mode = (_drag.type === 'move') ? _mode : 'dragging';
            _updateDisplay();
        };

        const _onMove = (e) => {
            if (!_drag) return;
            const dx = e.clientX - _drag.ox, dy = e.clientY - _drag.oy;
            if (_drag.type === 'move') {
                const nl = Math.max(0, Math.min(window.innerWidth - SIZE, _drag.sx + dx));
                const nt = Math.max(0, Math.min(window.innerHeight - SIZE, _drag.sy + dy));
                b.style.left = nl + 'px'; b.style.top = nt + 'px';
                return;
            }
            _drag.dist = Math.abs(dy);
            _drag.dir = dy > 0 ? 1 : -1;
            const sens = STATE.scrollSensitivity || 2;
            const maxSpd = STATE.scrollMaxSpeed || 600;
            _speed = Math.min(maxSpd, _drag.dist * sens);
            _dir = _drag.dir;
            if (dx < -50) {
                _mode = 'locked'; b.style.cursor = 'grab'; _drag = null; _updateDisplay(); return;
            }
            if (dx > 50) {
                _mode = 'idle'; _speed = 0; b.style.cursor = 'grab'; _drag = null; _stopRaf(); _updateDisplay(); return;
            }
            _updateDisplay();
        };

        const _onUp = (e) => {
            if (!_drag) return;
            if (_drag.type === 'move') {
                // 读 style 里的坐标，不用 offsetLeft/offsetTop（那会强制布局）
                STATE.scrollBallX = Math.round(parseFloat(b.style.left) || 0);
                STATE.scrollBallY = Math.round(parseFloat(b.style.top) || 0);
                saveState('custom_scroll_ball_x', STATE.scrollBallX); saveState('custom_scroll_ball_y', STATE.scrollBallY);
            } else if (_drag.type === 'scroll' && _mode === 'dragging') {
                _mode = 'idle'; _speed = 0; _stopRaf();
            }
            b.style.cursor = 'grab'; _drag = null; _updateDisplay();
        };

        b.addEventListener('mousedown', _onDown);
        document.addEventListener('mousemove', _onMove);
        document.addEventListener('mouseup', _onUp);
        // 兜底：鼠标在窗口外松开 / 窗口失焦时收不到 mouseup，会把拖拽状态卡住（页面一直自滚、点不动）
        window.addEventListener('mouseup', _onUp, true);
        window.addEventListener('blur', () => { if (_drag || _mode === 'dragging') _onUp({}); });
        document.addEventListener('mouseleave', () => { if (_mode === 'dragging') _onUp({}); });
        // 手动滚轮 / 按键 → 取消自动滚动
        window.addEventListener('wheel', () => { if (_mode === 'locked') { _mode = 'idle'; _speed = 0; _stopRaf(); _updateDisplay(); } }, { passive: true });
        window.addEventListener('keydown', () => { if (_mode === 'locked') { _mode = 'idle'; _speed = 0; _stopRaf(); _updateDisplay(); } }, { passive: true });

        // 快捷跳转核心函数
        const execScrollJump = (dir) => {
            const h = window.innerHeight;
            let px;
            switch (STATE.scrollJumpAmount) {
                case '1': px = h; break;
                case '1/2': px = h / 2; break;
                case '2/3': default: px = h * 2 / 3; break;
            }
            window.scrollBy({ top: px * dir, behavior: 'smooth' });
        };

        // 键盘快捷键：Z 向上跳转，X 向下跳转
        window.addEventListener('keydown', (e) => {
            if (STATE.scrollJumpMode !== 'zx') return;
            if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.isContentEditable) return;
            const key = e.key.toLowerCase();
            let dir = 0;
            if (key === 'z') dir = -1;
            else if (key === 'x') dir = 1;
            else return;
            e.preventDefault();
            execScrollJump(dir);
        });

        // ---- 鼠标侧键：长按连续滚动 ----
        let _mouseJumpDir = 0;      // -1=上, 0=无, 1=下
        let _mouseJumpRaf = null;   // smooth 模式 rAF
        let _mouseJumpTimer = null; // interval 模式定时器

        const _stopMouseJump = () => {
            _mouseJumpDir = 0;
            if (_mouseJumpRaf) { cancelAnimationFrame(_mouseJumpRaf); _mouseJumpRaf = null; }
            if (_mouseJumpTimer) { clearInterval(_mouseJumpTimer); _mouseJumpTimer = null; }
        };

        const _startMouseJump = (dir) => {
            _stopMouseJump();
            _mouseJumpDir = dir;
            const hold = STATE.scrollJumpMouseHold || 'smooth';

            if (hold === 'jump') {
                // 单次跳转：mousedown 时跳一次，不再持续
                execScrollJump(dir);
            } else if (hold === 'smooth') {
                // 平滑滚动：rAF 循环
                const speed = STATE.scrollJumpMouseSpeed || 400;
                let lastTime = performance.now();
                const step = (now) => {
                    if (_mouseJumpDir === 0) return;
                    const dt = (now - lastTime) / 1000;
                    lastTime = now;
                    const px = speed * dt * _mouseJumpDir;
                    window.scrollBy(0, px);
                    _mouseJumpRaf = requestAnimationFrame(step);
                };
                _mouseJumpRaf = requestAnimationFrame(step);
            } else if (hold === 'interval') {
                // 间隔模式：用即时滚动（非 smooth），避免动画叠加造成顿挫
                const h = window.innerHeight;
                let px;
                switch (STATE.scrollJumpAmount) {
                    case '1': px = h; break;
                    case '1/2': px = h / 2; break;
                    case '2/3': default: px = h * 2 / 3; break;
                }
                window.scrollBy(0, px * dir);
                const interval = STATE.scrollJumpMouseInterval || 500;
                _mouseJumpTimer = setInterval(() => {
                    if (_mouseJumpDir === 0) { _stopMouseJump(); return; }
                    window.scrollBy(0, px * _mouseJumpDir);
                }, interval);
            }
        };

        window.addEventListener('mousedown', (e) => {
            if (STATE.scrollJumpMode !== 'mouse') return;
            if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.isContentEditable) return;
            let dir = 0;
            if (e.button === 3) dir = -1;      // 侧边后退键 → 向上
            else if (e.button === 4) dir = 1;  // 侧边前进键 → 向下
            else return;
            e.preventDefault();
            e.stopPropagation();
            _startMouseJump(dir);
        }, true);

        window.addEventListener('mouseup', (e) => {
            if (STATE.scrollJumpMode !== 'mouse') return;
            if (e.button === 3 || e.button === 4) {
                e.preventDefault();
                e.stopPropagation();
                _stopMouseJump();
            }
        }, true);

        // 拦截 auxclick（某些浏览器用此事件触发侧键导航）
        window.addEventListener('auxclick', (e) => {
            if (STATE.scrollJumpMode !== 'mouse') return;
            if (e.button === 3 || e.button === 4) {
                e.preventDefault();
                e.stopPropagation();
            }
        }, true);

        // 页面可滚动就显示（同时受开关控制）
        // 注意：读 scrollHeight 会强制同步布局，所以合并到一帧里只做一次，
        // 否则 body 上每次 DOM 变化（提取/翻页/Toast）都会触发一次全页重排
        let _visTimer = 0;
        const _checkVisibility = () => {
            // 防抖：卡片批量初始化时会连续触发上百次，每次都读 scrollHeight 会强制全页重排
            if (_visTimer) clearTimeout(_visTimer);
            _visTimer = setTimeout(() => {
                _visTimer = 0;
                if (!STATE.scrollBallEnabled) {
                    if (b.style.display !== 'none') b.style.display = 'none';
                    return;
                }
                const need = document.documentElement.scrollHeight > window.innerHeight * 1.2 ? 'flex' : 'none';
                if (b.style.display !== need) b.style.display = need;
            }, 200);
        };
        _checkVisibility();
        // 监听 DOM 变化 + 滚动（多页加载后页面变长）
        const _obs = new MutationObserver(_checkVisibility);
        _obs.observe(document.body, { childList: true, subtree: true });
        // 滚动不会改变页面高度，MutationObserver 已经覆盖内容变化，这里不再监听 scroll
        _updateDisplay();
        return b;
    })();
    document.body.appendChild(SCROLL_BALL);

    // ================= 快捷跳转按钮（滚动小球右侧上下按钮） =================
    (() => {
        const JSIZE = 88, JGAP = 6;
        const getJumpPx = () => {
            const h = window.innerHeight;
            switch (STATE.scrollJumpAmount) {
                case '1': return h;
                case '1/2': return h / 2;
                case '2/3': default: return h * 2 / 3;
            }
        };
        const mkJumpBtn = (label, dir, topOffset) => {
            const btn = document.createElement('div');
            btn.style.cssText = `position:fixed;z-index:150000;width:${JSIZE}px;height:${JSIZE}px;border-radius:50%;background:rgba(40,167,69,0.82);color:#fff;display:none;align-items:center;justify-content:center;cursor:pointer;font-size:22px;font-weight:bold;box-shadow:0 6px 20px rgba(0,0,0,0.3);user-select:none;transition:background 0.15s;`;
            btn.innerHTML = label;
            btn.title = dir > 0 ? '向下跳转' : '向上跳转';
            // 位置同步到滚动小球右侧（读 style 里的坐标，不读 offsetLeft/offsetTop，避免强制布局）
            const syncPos = () => {
                const ball = SCROLL_BALL;
                if (!ball || ball.style.display === 'none') { btn.style.display = 'none'; return; }
                if (!STATE.scrollBallEnabled) { btn.style.display = 'none'; return; }
                if (btn.style.display !== 'flex') btn.style.display = 'flex';
                const bl = Math.round(parseFloat(ball.style.left) || 0);
                const bt = Math.round(parseFloat(ball.style.top) || 0);
                btn.style.left = (bl + 88 + 10) + 'px';
                btn.style.top = (bt + topOffset) + 'px';
            };
            btn.addEventListener('click', (e) => {
                e.preventDefault(); e.stopPropagation();
                window.scrollBy({ top: getJumpPx() * dir, behavior: 'smooth' });
            });
            return { btn, syncPos };
        };
        const upBtn = mkJumpBtn('⬆', -1, 0);
        const dnBtn = mkJumpBtn('⬇', 1, 88 + JGAP);
        document.body.appendChild(upBtn.btn);
        document.body.appendChild(dnBtn.btn);
        // 初始同步 & 持续监听（统一合并到一帧，避免 body 每次 DOM 变化都重排一遍）
        let _posRaf = 0;
        const _syncPosSoon = () => {
            if (_posRaf) return;
            _posRaf = requestAnimationFrame(() => {
                _posRaf = 0;
                upBtn.syncPos(); dnBtn.syncPos();
            });
        };
        setTimeout(_syncPosSoon, 500);
        window.addEventListener('scroll', _syncPosSoon, { passive: true });
        window.addEventListener('resize', _syncPosSoon);
        new MutationObserver(_syncPosSoon).observe(document.body, { childList: true, subtree: true });
        // 暴露给键盘快捷键使用
        window._customJumpBtns = { getJumpPx };
    })();

    // 面板右上角折叠按钮
    const minimizeBtn = document.createElement('div');
    minimizeBtn.style.cssText = 'position:absolute; top:-16px; right:-16px; width:32px; height:32px; background:#dc3545; color:#fff; border-radius:50%; display:flex; align-items:center; justify-content:center; cursor:pointer; font-size:18px; box-shadow:0 2px 8px rgba(0,0,0,0.2); z-index:1;';
    minimizeBtn.innerText = '−';
    minimizeBtn.title = '折叠面板';
    minimizeBtn.style.position = 'fixed';
    minimizeBtn.style.bottom = 'auto';
    minimizeBtn.style.top = 'auto';
    minimizeBtn.onclick = (e) => {
        e.stopPropagation();
        panel.style.display = 'none'; minimizeBall.style.display = 'flex'; unhideMiniBall.style.display = 'flex'; login115Ball.style.display = 'flex'; recordMiniBall.style.display = 'flex'; bookmarkStarBall.style.display = 'flex'; bookmarkNormalBall.style.display = 'flex'; extractBall.style.display = 'flex';
        STATE.panelMinimized = true;
        minimizeBtn.style.display = 'none';
    };
    minimizeBall.onclick = () => {
        panel.style.display = ''; minimizeBall.style.display = 'none'; unhideMiniBall.style.display = 'none'; login115Ball.style.display = 'none'; recordMiniBall.style.display = 'none'; bookmarkStarBall.style.display = 'none'; bookmarkNormalBall.style.display = 'none'; extractBall.style.display = 'none'; minimizeBtn.style.display = 'flex';
        STATE.panelMinimized = false;
    };
    document.body.appendChild(minimizeBtn);

    // 定位折叠按钮到面板右上角
    const updateMinBtnPos = () => {
        if (panel.style.display === 'none') { minimizeBtn.style.display = 'none'; return; }
        const rect = panel.getBoundingClientRect();
        if (minimizeBtn.style.display !== 'flex') minimizeBtn.style.display = 'flex';
        minimizeBtn.style.top = (rect.top - 16) + 'px';
        minimizeBtn.style.left = (rect.right - 16) + 'px';
    };
    // 滚动时每帧只算一次（getBoundingClientRect 会强制布局）
    let _minBtnTimer = 0;
    const updateMinBtnPosSoon = () => {
        // 面板构建/展开时会连续触发几十次，每次都读 rect 会强制布局，这里合并成 100ms 一次
        if (_minBtnTimer) clearTimeout(_minBtnTimer);
        _minBtnTimer = setTimeout(() => {
            _minBtnTimer = 0;
            requestAnimationFrame(updateMinBtnPos);
        }, 100);
    };
    updateMinBtnPos();
    new MutationObserver(updateMinBtnPosSoon).observe(panel, { attributes: true, childList: true, subtree: true });
    window.addEventListener('resize', updateMinBtnPosSoon);
    // 面板是 position:fixed，滚动不会改变它的位置，不需要跟着滚动重算（省掉每次滚动的强制布局）

    // ================= 启动时应用面板默认状态 =================
    if (STATE.panelStartMinimized) {
        panel.style.display = 'none';
        minimizeBall.style.display = 'flex';
        unhideMiniBall.style.display = 'flex';
        login115Ball.style.display = 'flex';
        recordMiniBall.style.display = 'flex';
        minimizeBtn.style.display = 'none';
        STATE.panelMinimized = true;
    }

    // ================= 启动时自动执行多页加载 =================
    if (STATE.autoBulkLoadOnPageLoad && threadListContainer) {
        setTimeout(() => {
            bulkLoadPages(STATE.bulkLoadPageCount);
        }, 1000);
    }

    // ================= 启动时自动全选并提取 =================
    // 如果开启了自动多页加载且有下一页，则由 bulkLoadPages 统一处理提取，此处跳过
    // 如果没有下一页（帖子太少），自动多页加载会直接 return，此时仍需此处兜底提取
    const _hasNextPage = !!document.querySelector('a.nxt');
    if (STATE.autoExtractOnLoad && !(STATE.autoBulkLoadOnPageLoad && _hasNextPage)) {
        setTimeout(() => {
            // 搜索页（search.php）的卡片不是 tbody，之前漏掉了 → 搜索页永远不出图/链接
            const visibleCbs = document.querySelectorAll(
                'tbody[id^="normalthread_"]:not(.custom-hidden) .custom-thread-checkbox, ' +
                '.custom-search-card .custom-thread-checkbox'
            );
            if (visibleCbs.length > 0) {
                visibleCbs.forEach(cb => { cb.checked = true; });
                btnExtract.click();
            }
        }, 800);
    }

    // ================= 启动时自动展开115面板 =================
    if (STATE.offline115AutoOpen) {
        showDashboard('offline115');
    }

    // ================= 帖子详情页：内联 TXT/ZIP 内容展示 =================
    const initDetailPage = async () => {
        const postList = document.querySelector('#postlist');
        if (!postList) return;
        // 排除列表页（有多个 normalthread tbody 的是列表页）
        if (document.querySelector('tbody[id^="normalthread_"]')) return;

        const toAbs = (raw) => { try { return new URL(raw, location.href).href; } catch(e) { return raw; } };
        const allMergedTexts = [];

        // ---- 收藏小球点击逻辑（详情页专用） ----
        const _detailTid = tidFromHref(location.href);
        const _detailTitle = (() => {
            if (!_detailTid) return '';
            const t = document.querySelector('#thread_subject') || document.querySelector('h1.ts') || document.querySelector('title');
            return t ? t.innerText.trim().replace(/\s+/g, ' ').slice(0, 200) : location.href;
        })();
        if (_detailTid) {
            // 重要收藏球
            bookmarkStarBall.style.display = 'flex';
            bookmarkStarBall.style.opacity = (getBookmarkType(_detailTid) === 'important') ? '1' : '0.6';
            bookmarkStarBall.onclick = (e) => {
                e.stopPropagation();
                if (isBookmarked(_detailTid) && getBookmarkType(_detailTid) === 'important') {
                    removeBookmark(_detailTid); showToast('已取消收藏', 'info');
                    bookmarkStarBall.style.opacity = '0.6'; bookmarkNormalBall.style.opacity = '0.6';
                } else {
                    addBookmark(_detailTid, _detailTitle, location.href, 'important');
                    showToast('已收藏为重要⭐', 'success');
                    bookmarkStarBall.style.opacity = '1'; bookmarkNormalBall.style.opacity = '0.6';
                }
            };
            // 一般收藏球
            bookmarkNormalBall.style.display = 'flex';
            bookmarkNormalBall.style.opacity = (getBookmarkType(_detailTid) === 'normal') ? '1' : '0.6';
            bookmarkNormalBall.onclick = (e) => {
                e.stopPropagation();
                if (isBookmarked(_detailTid) && getBookmarkType(_detailTid) === 'normal') {
                    removeBookmark(_detailTid); showToast('已取消收藏', 'info');
                    bookmarkStarBall.style.opacity = '0.6'; bookmarkNormalBall.style.opacity = '0.6';
                } else {
                    addBookmark(_detailTid, _detailTitle, location.href, 'normal');
                    showToast('已收藏为一般📌', 'success');
                    bookmarkNormalBall.style.opacity = '1'; bookmarkStarBall.style.opacity = '0.6';
                }
            };
            // 资源提取球（初始显示）
            extractBall.style.display = 'flex';
        }


        // 详情页推送函数（实现见 offline115PushLinks，复用115面板的目录设置）
        // folderNameOverride: 传入则使用该文件夹名（离线保存目录仍用面板原设置），否则用面板新建文件夹输入框
        const detailPushTo115 = async (links, btn, folderNameOverride) => {
            return offline115PushLinks(links, btn, { folderNameOverride, logTag: '从帖子详情推送' });
        };

        // 遍历所有楼层
        const posts = postList.querySelectorAll('div[id^="post_"]');
        for (const post of posts) {
            const contentEl = post.querySelector('.t_f, .pcb');
            if (!contentEl) continue;

            const seenUrls = new Set();
            const linkEls = [];

            // 收集 txt / zip / rar / 7z 链接
            contentEl.querySelectorAll('a[href$=".txt"], a[href$=".TXT"], a[href$=".zip"], a[href$=".ZIP"], a[href$=".rar"], a[href$=".RAR"], a[href$=".7z"], a[href$=".7Z"], a[href*="mod=attachment"]').forEach(a => {
                const href = toAbs(a.getAttribute('href'));
                if (seenUrls.has(href)) return;
                const text = a.innerText.trim() + ' ' + (a.nextElementSibling ? a.nextElementSibling.innerText : '');
                if (text.includes('.txt') || href.toLowerCase().endsWith('.txt')) {
                    seenUrls.add(href);
                    linkEls.push({ el: a, href, name: text.trim() || '文本文件', type: 'txt' });
                } else if (/\.(zip|rar|7z)$/i.test(href) || /\.(zip|rar|7z)/i.test(text)) {
                    seenUrls.add(href);
                    const ext = href.match(/\.(zip|rar|7z)$/i)?.[1]?.toLowerCase() || 'zip';
                    linkEls.push({ el: a, href, name: text.trim() || '压缩包', type: ext });
                } else if (/\.torrent/i.test(text)) {
                    seenUrls.add(href);
                    linkEls.push({ el: a, href, name: text.trim() || '种子文件', type: 'torrent' });
                }
            });

            // 扫描 magnet / ed2k 直链，添加内联推送按钮
            const magnetRegex2 = /magnet:\?xt=urn:btih:[0-9a-zA-Z]{32,40}/gi;
            const ed2kRegex2 = /ed2k:\/\/\|file\|[^|]+\|\d+\|[a-fA-F0-9]{32}\|/gi;
            const combinedRegex = new RegExp(`(${magnetRegex2.source}|${ed2kRegex2.source})`, 'gi');
            const pushSeen2 = new Set();

            // 创建推送按钮的工厂函数
            const createPushBtn = (href) => {
                if (pushSeen2.has(href)) return null;
                pushSeen2.add(href);
                const pushBtn = document.createElement('button');
                pushBtn.type = 'button';
                pushBtn.innerText = '☁️';
                pushBtn.style.cssText = 'display:inline-block; font-size:12px; cursor:pointer; padding:0 8px; margin-left:3px; background:#fd7e14; color:#fff; border:none; border-radius:2px; vertical-align:baseline; line-height:1.4;';
                pushBtn.title = '推送到115';
                pushBtn.onclick = (ev) => {
                    ev.preventDefault(); ev.stopPropagation();
                    detailPushTo115([href], pushBtn);
                };
                // 推送单条并按帖子标题重命名（紧随右侧，同尺寸）
                const titleBtn = offline115MakeTitleBtn(pushBtn, [href], () => _detailTitle, '☁️✏️');
                const btnWrap = document.createElement('span');
                btnWrap.style.cssText = 'display:inline-block; white-space:nowrap;';
                btnWrap.appendChild(pushBtn);
                btnWrap.appendChild(titleBtn);
                return btnWrap;
            };

            // 1. <a> 标签形式的 magnet/ed2k 链接 → 紧贴链接右侧
            contentEl.querySelectorAll('a[href^="magnet:"], a[href^="MAGNET:"], a[href^="ed2k://"], a[href^="ED2K://"]').forEach(a => {
                const btn = createPushBtn(a.href);
                if (btn) {
                    // 用 inline span 包裹链接和按钮，确保在同一行
                    const wrapper = document.createElement('span');
                    wrapper.style.cssText = 'display:inline; white-space:nowrap;';
                    a.parentNode.insertBefore(wrapper, a);
                    wrapper.appendChild(a);
                    wrapper.appendChild(btn);
                }
            });

            // 2. 纯文本中的 magnet/ed2k 链接 → 用 TreeWalker 找到文本节点，精确插入
            const walker = document.createTreeWalker(contentEl, NodeFilter.SHOW_TEXT, null, false);
            const textNodesToProcess = [];
            while (walker.nextNode()) {
                const node = walker.currentNode;
                // 跳过 <a> 标签内部的文本（上面已处理）
                if (node.parentNode.tagName === 'A') continue;
                // 跳过 <script> / <style>
                const parentTag = node.parentNode.tagName;
                if (parentTag === 'SCRIPT' || parentTag === 'STYLE') continue;
                if (combinedRegex.test(node.nodeValue)) {
                    textNodesToProcess.push(node);
                }
                combinedRegex.lastIndex = 0;
            }

            for (const textNode of textNodesToProcess) {
                const text = textNode.nodeValue;
                const parent = textNode.parentNode;
                combinedRegex.lastIndex = 0;
                let lastIndex = 0;
                let match;
                const fragment = document.createDocumentFragment();

                while ((match = combinedRegex.exec(text)) !== null) {
                    // 添加链接前的普通文本
                    if (match.index > lastIndex) {
                        fragment.appendChild(document.createTextNode(text.substring(lastIndex, match.index)));
                    }
                    // 创建链接文本 span
                    const linkSpan = document.createElement('span');
                    linkSpan.style.cssText = 'color:#007bff; word-break:break-all;';
                    linkSpan.textContent = match[0];
                    fragment.appendChild(linkSpan);
                    // 紧接着插入推送按钮
                    const btn = createPushBtn(match[0]);
                    if (btn) fragment.appendChild(btn);
                    lastIndex = match.index + match[0].length;
                }
                // 添加剩余文本
                if (lastIndex < text.length) {
                    fragment.appendChild(document.createTextNode(text.substring(lastIndex)));
                }
                // 替换原文本节点
                parent.replaceChild(fragment, textNode);
            }

            if (linkEls.length === 0 && pushSeen2.size === 0) continue;

            // 逐个处理：内联显示在链接下方 + 收集到全局
            for (const info of linkEls) {
                let content = null;

                if (info.type === 'txt') {
                    try {
                        content = await fetchTxtContent(info.href);
                    } catch (err) {
                        content = `[读取失败: ${err.message}]`;
                    }
                } else if (info.type === 'zip') {
                    try {
                        const result = await fetchAndExtractArchive(info.href, 'zip');
                        if (result.error) {
                            content = `[${result.error}]`;
                        } else if (result.txtFiles && result.txtFiles.length > 0) {
                            content = result.txtFiles.map(tf =>
                                `━━ ${tf.filename} ━━\n${tf.content}`
                            ).join('\n\n');
                        } else {
                            content = '[压缩包内未找到 .txt 文件]';
                        }
                    } catch (err) {
                        content = `[解压失败: ${err.message}]`;
                    }
                } else if (info.type === 'torrent') {
                    // 种子→磁力转换，显示磁力链接
                    try {
                        const result = await torrentToMagnet(info.href);
                        if (result && result.magnet) {
                            content = result.magnet;
                        } else {
                            content = `[种子转换失败: ${result?.error || '未知错误'}]`;
                        }
                    } catch (err) {
                        content = `[种子转换失败: ${err.message}]`;
                    }
                } else {
                    content = `[${info.type.toUpperCase()} 格式需在本地解压，浏览器无法直接处理]`;
                }

                if (content) {
                    allMergedTexts.push({ name: info.name, content });

                    // 从内容中提取离线链接
                    const magnetMatches = content.match(/magnet:\?xt=urn:btih:[0-9a-zA-Z]{32,40}/gi) || [];
                    const ed2kMatches = content.match(/ed2k:\/\/\|file\|[^|]+\|\d+\|[a-fA-F0-9]{32}\|/gi) || [];
                    const extractedLinks = [...new Set([...magnetMatches, ...ed2kMatches])];

                    // ---- 内联展示：在链接正下方插入 ----
                    const inlineWrap = document.createElement('div');
                    inlineWrap.style.cssText = 'margin:6px 0; border:1px solid #dee2e6; border-radius:4px; padding:8px; background:#fdfdfd;';

                    const inlineHeader = document.createElement('div');
                    inlineHeader.style.cssText = 'display:flex; align-items:center; justify-content:space-between; margin-bottom:4px; flex-wrap:wrap; gap:4px;';
                    const icon = info.type === 'txt' ? '📄' : info.type === 'torrent' ? '🧲' : '📦';
                    const inlineTitle = document.createElement('span');
                    inlineTitle.style.cssText = 'font-size:12px; font-weight:bold; color:#495057;';
                    inlineTitle.innerText = `${icon} ${info.name}`;
                    inlineHeader.appendChild(inlineTitle);

                    const inlineBtnRow = document.createElement('div');
                    inlineBtnRow.style.cssText = 'display:flex; gap:4px;';
                    const inlineCopyBtn = document.createElement('button');
                    inlineCopyBtn.type = 'button'; inlineCopyBtn.innerText = '复制';
                    inlineCopyBtn.style.cssText = 'font-size:11px; cursor:pointer; padding:2px 8px; background:#6c757d; color:#fff; border:none; border-radius:3px;';
                    inlineCopyBtn.onclick = (ev) => { ev.preventDefault(); ev.stopPropagation(); navigator.clipboard.writeText(content).then(() => { inlineCopyBtn.innerText = '已复制'; setTimeout(() => inlineCopyBtn.innerText = '复制', 2000); }); };
                    inlineBtnRow.appendChild(inlineCopyBtn);

                    // 如果内容中有离线链接，添加推送按钮
                    if (extractedLinks.length > 0) {
                        const inlinePushBtn = document.createElement('button');
                        inlinePushBtn.type = 'button'; inlinePushBtn.innerText = `☁️ 推送${extractedLinks.length}条到115`;
                        inlinePushBtn.style.cssText = 'font-size:11px; cursor:pointer; padding:2px 16px; background:#fd7e14; color:#fff; border:none; border-radius:3px; font-weight:bold;';
                        inlinePushBtn.onclick = (ev) => { ev.preventDefault(); ev.stopPropagation(); detailPushTo115(extractedLinks, inlinePushBtn); };
                        inlineBtnRow.appendChild(inlinePushBtn);
                    }

                    inlineHeader.appendChild(inlineBtnRow);
                    inlineWrap.appendChild(inlineHeader);

                    const inlinePre = document.createElement('pre');
                    inlinePre.textContent = content;
                    inlinePre.style.cssText = 'max-height:200px; overflow-y:auto; background:#f8f9fa; padding:8px; border-radius:3px; font-size:11px; white-space:pre-wrap; word-break:break-all; margin:0;';
                    inlineWrap.appendChild(inlinePre);

                    if (content.length > 500) {
                        const inlineToggle = document.createElement('button');
                        inlineToggle.type = 'button'; inlineToggle.innerText = '展开全文';
                        inlineToggle.style.cssText = 'font-size:11px; margin-top:4px; cursor:pointer; padding:2px 8px; background:#e9ecef; border:1px solid #ccc; border-radius:3px;';
                        inlineToggle.onclick = (ev) => { ev.preventDefault(); ev.stopPropagation(); if (inlinePre.style.maxHeight === '200px') { inlinePre.style.maxHeight = 'none'; inlineToggle.innerText = '收起'; } else { inlinePre.style.maxHeight = '200px'; inlineToggle.innerText = '展开全文'; } };
                        inlineWrap.appendChild(inlineToggle);
                    }

                    // 插入到链接的下一个兄弟节点之后
                    info.el.parentNode.insertBefore(inlineWrap, info.el.nextSibling.nextSibling || info.el.nextSibling);
                }
            }
        }

        // ---- 提取弹窗：合并所有内容 ----
        // 收集页面上所有 magnet/ed2k 链接和种子链接
        const pageLinks = { magnets: [], ed2ks: [], torrents: [] };
        const pageSeen = new Set();
        postList.querySelectorAll('a[href^="magnet:"], a[href^="ed2k://"], a[href$=".torrent"], a[href*=".torrent?"]').forEach(a => {
            const href = toAbs(a.href);
            if (pageSeen.has(href)) return;
            pageSeen.add(href);
            if (/^magnet:/i.test(href)) pageLinks.magnets.push(href);
            else if (/^ed2k:\/\//i.test(href)) pageLinks.ed2ks.push(href);
            else if (/\.torrent/i.test(href)) pageLinks.torrents.push(href);
        });
        // 扫描附件链接中的种子（mod=attachment + 文本含 .torrent）
        postList.querySelectorAll('a[href*="mod=attachment"]').forEach(a => {
            const href = toAbs(a.href);
            if (pageSeen.has(href)) return;
            const text = a.innerText.trim();
            if (/\.torrent/i.test(text)) {
                pageSeen.add(href);
                pageLinks.torrents.push(href);
            }
        });
        // 扫描文本节点中的 magnet/ed2k
        const pageWalker = document.createTreeWalker(postList, NodeFilter.SHOW_TEXT, null, false);
        while (pageWalker.nextNode()) {
            const node = pageWalker.currentNode;
            if (node.parentNode.tagName === 'A' || node.parentNode.tagName === 'SCRIPT' || node.parentNode.tagName === 'STYLE') continue;
            const magnets = node.nodeValue.match(/magnet:\?xt=urn:btih:[0-9a-zA-Z]{32,40}/gi) || [];
            const ed2ks = node.nodeValue.match(/ed2k:\/\/\|file\|[^|]+\|\d+\|[a-fA-F0-9]{32}\|/gi) || [];
            magnets.forEach(m => { if (!pageSeen.has(m)) { pageSeen.add(m); pageLinks.magnets.push(m); } });
            ed2ks.forEach(e => { if (!pageSeen.has(e)) { pageSeen.add(e); pageLinks.ed2ks.push(e); } });
        }

        // 填充提取弹窗
        const buildExtractPopup = async () => {
            extractPopup.innerHTML = '<div style="text-align:center;padding:20px;color:#888;">🔄 正在收集资源...</div>';

            // 收集 TXT 内容中的链接
            const allExtractedLinks = [];
            allMergedTexts.forEach(t => {
                const magnetMatches = t.content.match(/magnet:\?xt=urn:btih:[0-9a-zA-Z]{32,40}/gi) || [];
                const ed2kMatches = t.content.match(/ed2k:\/\/\|file\|[^|]+\|\d+\|[a-fA-F0-9]{32}\|/gi) || [];
                [...magnetMatches, ...ed2kMatches].forEach(link => {
                    if (!allExtractedLinks.includes(link)) allExtractedLinks.push(link);
                });
            });

            // 合并所有链接
            const allMagnets = [...new Set([...pageLinks.magnets, ...allExtractedLinks.filter(l => /^magnet:/i.test(l))])];
            const allEd2ks = [...new Set([...pageLinks.ed2ks, ...allExtractedLinks.filter(l => /^ed2k:\/\//i.test(l))])];

            // 种子转磁力
            const torrentMagnets = [];
            for (const tUrl of pageLinks.torrents) {
                try {
                    const result = await torrentToMagnet(tUrl);
                    if (result && result.magnet) torrentMagnets.push(result.magnet);
                } catch (e) { /* skip failed torrents */ }
            }
            const allLinks = [...allMagnets, ...allEd2ks, ...torrentMagnets];

            // 构建弹窗内容
            extractPopup.innerHTML = '';
            const popupTitle = document.createElement('div');
            popupTitle.style.cssText = 'font-size:13px; font-weight:bold; color:#495057; margin-bottom:6px;';
            const parts = [];
            if (allMergedTexts.length > 0) parts.push(`${allMergedTexts.length} 个文件`);
            if (allMagnets.length > 0) parts.push(`${allMagnets.length} 磁力`);
            if (allEd2ks.length > 0) parts.push(`${allEd2ks.length} ed2k`);
            if (torrentMagnets.length > 0) parts.push(`${torrentMagnets.length} 种子→磁力`);
            popupTitle.innerText = '📦 ' + (parts.length > 0 ? parts.join(' / ') : '无资源');
            extractPopup.appendChild(popupTitle);

            if (allLinks.length > 0) {
                const btnRow = document.createElement('div');
                btnRow.style.cssText = 'display:flex; gap:4px; margin-bottom:6px;';
                const copyAllBtn = document.createElement('button');
                copyAllBtn.type = 'button'; copyAllBtn.innerText = '复制全部';
                copyAllBtn.style.cssText = 'font-size:11px; cursor:pointer; padding:3px 10px; background:#6c757d; color:#fff; border:none; border-radius:3px; font-weight:bold;';
                copyAllBtn.onclick = () => { navigator.clipboard.writeText(allLinks.join('\n')).then(() => { copyAllBtn.innerText = '已复制'; setTimeout(() => copyAllBtn.innerText = '复制全部', 2000); }); };
                btnRow.appendChild(copyAllBtn);
                const pushAllBtn = document.createElement('button');
                pushAllBtn.type = 'button'; pushAllBtn.innerText = `☁️ 推送全部(${allLinks.length})`;
                pushAllBtn.style.cssText = 'font-size:11px; cursor:pointer; padding:3px 14px; background:#fd7e14; color:#fff; border:none; border-radius:3px; font-weight:bold;';
                pushAllBtn.onclick = () => { detailPushTo115(allLinks, pushAllBtn); };
                btnRow.appendChild(pushAllBtn);
                // 推送全部并按帖子标题重命名
                btnRow.appendChild(offline115MakeTitleBtn(pushAllBtn, allLinks, () => _detailTitle, '☁️ 推送+标题'));
                extractPopup.appendChild(btnRow);

                // 链接列表
                const linkList = document.createElement('div');
                linkList.style.cssText = 'max-height:250px; overflow-y:auto; background:#f8f9fa; padding:6px; border-radius:4px; margin-bottom:6px;';
                allLinks.forEach(link => {
                    const line = document.createElement('div');
                    line.style.cssText = 'display:flex; align-items:center; gap:3px; padding:1px 0; border-bottom:1px solid #eee; font-size:10px;';
                    const tag = link.startsWith('magnet:') ? '🧲' : '📎';
                    const linkText = document.createElement('span');
                    linkText.style.cssText = 'flex:1; word-break:break-all; font-family:monospace; font-size:10px;';
                    linkText.innerText = tag + ' ' + (link.length > 80 ? link.substring(0, 80) + '...' : link);
                    linkText.title = link;
                    line.appendChild(linkText);
                    const copyBtn = document.createElement('button');
                    copyBtn.type = 'button'; copyBtn.innerText = '📋';
                    copyBtn.style.cssText = 'font-size:10px; cursor:pointer; padding:1px 4px; background:#6c757d; color:#fff; border:none; border-radius:2px; flex-shrink:0;';
                    copyBtn.onclick = (ev) => { ev.preventDefault(); ev.stopPropagation(); navigator.clipboard.writeText(link).then(() => { copyBtn.innerText = '✓'; setTimeout(() => copyBtn.innerText = '📋', 1500); }); };
                    line.appendChild(copyBtn);
                    const pushBtn = document.createElement('button');
                    pushBtn.type = 'button'; pushBtn.innerText = '☁️';
                    pushBtn.style.cssText = 'font-size:10px; cursor:pointer; padding:1px 6px; background:#fd7e14; color:#fff; border:none; border-radius:2px; flex-shrink:0;';
                    pushBtn.title = '推送到115';
                    pushBtn.onclick = (ev) => { ev.preventDefault(); ev.stopPropagation(); detailPushTo115([link], pushBtn); };
                    line.appendChild(pushBtn);
                    // 推送单条并按帖子标题重命名
                    line.appendChild(offline115MakeTitleBtn(pushBtn, [link], () => _detailTitle, '☁️✏️'));
                    linkList.appendChild(line);
                });
                extractPopup.appendChild(linkList);
            } else if (allMergedTexts.length === 0) {
                const empty = document.createElement('div');
                empty.style.cssText = 'color:#888; font-size:12px; text-align:center; padding:10px;';
                empty.innerText = '本页未发现资源链接';
                extractPopup.appendChild(empty);
            }

            // TXT/ZIP 内容
            if (allMergedTexts.length > 0) {
                const mergedContent = allMergedTexts.map(t => `━━━━ ${t.name} ━━━━\n${t.content}`).join('\n\n');
                const txtPre = document.createElement('pre');
                txtPre.textContent = mergedContent;
                txtPre.style.cssText = 'max-height:200px; overflow-y:auto; background:#f8f9fa; padding:8px; border-radius:4px; font-size:11px; white-space:pre-wrap; word-break:break-all; margin:0;';
                extractPopup.appendChild(txtPre);
                if (mergedContent.length > 500) {
                    const toggle = document.createElement('button');
                    toggle.type = 'button'; toggle.innerText = '展开全文';
                    toggle.style.cssText = 'font-size:11px; margin-top:4px; cursor:pointer; padding:2px 8px; background:#e9ecef; border:1px solid #ccc; border-radius:3px;';
                    toggle.onclick = () => { if (txtPre.style.maxHeight === '200px') { txtPre.style.maxHeight = 'none'; toggle.innerText = '收起'; } else { txtPre.style.maxHeight = '200px'; toggle.innerText = '展开全文'; } };
                    extractPopup.appendChild(toggle);
                }
            }

            // ---- 页面顶部综合提取展示卡 ----
            const cardWrap = document.createElement('div');
            cardWrap.style.cssText = 'max-width:980px; margin:0 auto 12px; border:2px solid #ffc107; border-radius:6px; padding:10px; background:#fffdf5;';
            const cardHeader = document.createElement('div');
            cardHeader.style.cssText = 'display:flex; align-items:center; justify-content:space-between; margin-bottom:6px; flex-wrap:wrap; gap:6px;';
            const cardTitle = document.createElement('span');
            cardTitle.style.cssText = 'font-size:13px; font-weight:bold; color:#495057;';
            const cardParts = [];
            if (allMagnets.length > 0) cardParts.push(`${allMagnets.length} 磁力`);
            if (allEd2ks.length > 0) cardParts.push(`${allEd2ks.length} ed2k`);
            if (torrentMagnets.length > 0) cardParts.push(`${torrentMagnets.length} 种子→磁力`);
            if (allMergedTexts.length > 0) cardParts.push(`${allMergedTexts.length} 个TXT/ZIP`);
            cardTitle.innerText = '📦 综合提取展示卡' + (cardParts.length > 0 ? ' (' + cardParts.join(' / ') + ')' : '');
            cardHeader.appendChild(cardTitle);

            if (allLinks.length > 0) {
                const cardBtnRow = document.createElement('div');
                cardBtnRow.style.cssText = 'display:flex; gap:4px;';
                const cardCopyBtn = document.createElement('button');
                cardCopyBtn.type = 'button'; cardCopyBtn.innerText = '复制全部';
                cardCopyBtn.style.cssText = 'font-size:11px; cursor:pointer; padding:3px 10px; background:#6c757d; color:#fff; border:none; border-radius:3px; font-weight:bold;';
                cardCopyBtn.onclick = () => { navigator.clipboard.writeText(allLinks.join('\n')).then(() => { cardCopyBtn.innerText = '已复制'; setTimeout(() => cardCopyBtn.innerText = '复制全部', 2000); }); };
                cardBtnRow.appendChild(cardCopyBtn);
                const cardPushBtn = document.createElement('button');
                cardPushBtn.type = 'button'; cardPushBtn.innerText = `☁️ 推送全部(${allLinks.length})`;
                cardPushBtn.style.cssText = 'font-size:11px; cursor:pointer; padding:3px 14px; background:#fd7e14; color:#fff; border:none; border-radius:3px; font-weight:bold;';
                cardPushBtn.onclick = () => { detailPushTo115(allLinks, cardPushBtn); };
                cardBtnRow.appendChild(cardPushBtn);

                // 推送全部并按帖子标题重命名
                cardBtnRow.appendChild(offline115MakeTitleBtn(cardPushBtn, allLinks, () => _detailTitle, '☁️ 推送+标题'));

                // 按帖子标题新建文件夹并推送全部链接
                const cardFolderBtn = document.createElement('button');
                cardFolderBtn.type = 'button'; cardFolderBtn.innerText = '📁 按标题建文件夹推送';
                cardFolderBtn.title = '按帖子标题新建文件夹，并将全部链接推送到该文件夹';
                cardFolderBtn.style.cssText = 'font-size:11px; cursor:pointer; padding:3px 14px; background:#0d6efd; color:#fff; border:none; border-radius:3px; font-weight:bold;';
                cardFolderBtn.onclick = (ev) => {
                    ev.preventDefault(); ev.stopPropagation();
                    let folderName = (_detailTitle || '').replace(/[\\/:*?"<>|]/g, '_').replace(/\s+/g, ' ').trim().slice(0, 100);
                    if (!folderName) { showToast('未找到帖子标题，无法新建文件夹', 'error'); return; }
                    detailPushTo115(allLinks, cardFolderBtn, folderName);
                };
                cardBtnRow.appendChild(cardFolderBtn);

                cardHeader.appendChild(cardBtnRow);
            }
            cardWrap.appendChild(cardHeader);

            // ---- 购买主题 / 回复可见：把帖子正文里的 .locked 提取到卡片最上面 ----
            // 正文中间那块要滚很久才看得到，放这里就能一眼看到"还差多少钱能看"，直接点购买
            const _lockedEl = postList.querySelector('.locked');
            if (_lockedEl) {
                const _payLink = _lockedEl.querySelector('a[href*="action=pay"]');
                const _recLink = _lockedEl.querySelector('a[href*="action=viewpayments"]');
                const _replyLink = _lockedEl.querySelector('a[href*="action=reply"]');
                const _priceEl = _lockedEl.querySelector('strong');
                const _buyersEl = _lockedEl.querySelector('em.right') || _lockedEl.querySelector('em');
                // 纯文字提示：剔除按钮/链接/已购人数，避免出现"购买主题回复"这类残留
                const _clone = _lockedEl.cloneNode(true);
                _clone.querySelectorAll('a, button, em.right').forEach(n => n.remove());
                const _msg = (_clone.textContent || '').replace(/\s+/g, ' ').trim();

                const _openPay = (url) => {
                    if (!url) return;
                    if (typeof showWindow === 'function') {
                        try { showWindow('pay', url); return; } catch (err) {}
                    }
                    GM_openInTab(url, { active: true, insert: true });
                };

                const lockedBar = document.createElement('div');
                lockedBar.className = 'custom-buy-bar';
                lockedBar.style.margin = '0 0 8px';

                const info = document.createElement('span');
                info.className = 'custom-buy-info';
                const priceTxt = _priceEl ? _priceEl.innerText.replace(/\s+/g, ' ').trim() : '';
                const buyersNum = (_buyersEl ? (_buyersEl.innerText.match(/\d+/) || [])[0] : '') || '';
                if (_payLink) {
                    info.innerText = '🔒 需付 ' + (priceTxt || '金币') + ' 才能浏览'
                        + (buyersNum ? ' · 已购 ' + buyersNum + ' 人' : '');
                } else {
                    info.innerText = '🔒 ' + (_msg || '需要回复后才能查看隐藏内容');
                }
                info.title = (_lockedEl.innerText || '').replace(/\s+/g, ' ').trim();
                lockedBar.appendChild(info);

                const btns = document.createElement('div');
                btns.className = 'custom-buy-btns';
                if (_payLink) {
                    const btnBuy = document.createElement('button');
                    btnBuy.type = 'button';
                    btnBuy.innerText = '💰 购买主题';
                    btnBuy.onclick = (ev) => { ev.preventDefault(); ev.stopPropagation(); _openPay(_payLink.href); };
                    btns.appendChild(btnBuy);
                }
                if (_recLink) {
                    const btnRec = document.createElement('button');
                    btnRec.type = 'button';
                    btnRec.className = 'custom-buy-record';
                    btnRec.innerText = '📋 记录';
                    btnRec.onclick = (ev) => { ev.preventDefault(); ev.stopPropagation(); _openPay(_recLink.href); };
                    btns.appendChild(btnRec);
                }
                if (_replyLink) {
                    const btnReply = document.createElement('button');
                    btnReply.type = 'button';
                    btnReply.innerText = '💬 回复';
                    btnReply.onclick = (ev) => {
                        ev.preventDefault(); ev.stopPropagation();
                        if (typeof showWindow === 'function') { try { showWindow('reply', _replyLink.href); return; } catch (err) {} }
                        GM_openInTab(_replyLink.href, { active: true, insert: true });
                    };
                    btns.appendChild(btnReply);
                }
                if (btns.children.length) lockedBar.appendChild(btns);
                cardWrap.appendChild(lockedBar);
            }

            if (allLinks.length > 0) {
                const cardLinkList = document.createElement('div');
                cardLinkList.style.cssText = 'max-height:180px; overflow-y:auto; background:#f8f9fa; padding:6px; border-radius:4px; margin-bottom:6px;';
                allLinks.forEach(link => {
                    const line = document.createElement('div');
                    line.style.cssText = 'display:flex; align-items:center; gap:3px; padding:1px 0; border-bottom:1px solid #eee; font-size:11px;';
                    const tag = link.startsWith('magnet:') ? '🧲' : '📎';
                    const linkText = document.createElement('span');
                    linkText.style.cssText = 'flex:1; word-break:break-all; font-family:monospace;';
                    linkText.innerText = tag + ' ' + (link.length > 90 ? link.substring(0, 90) + '...' : link);
                    linkText.title = link;
                    line.appendChild(linkText);
                    const copyBtn = document.createElement('button');
                    copyBtn.type = 'button'; copyBtn.innerText = '复制';
                    copyBtn.style.cssText = 'font-size:10px; cursor:pointer; padding:2px 6px; background:#6c757d; color:#fff; border:none; border-radius:2px; flex-shrink:0;';
                    copyBtn.onclick = (ev) => { ev.preventDefault(); ev.stopPropagation(); navigator.clipboard.writeText(link).then(() => { copyBtn.innerText = '已复制'; setTimeout(() => copyBtn.innerText = '复制', 1500); }); };
                    line.appendChild(copyBtn);
                    const pushBtn = document.createElement('button');
                    pushBtn.type = 'button'; pushBtn.innerText = '☁️';
                    pushBtn.style.cssText = 'font-size:11px; cursor:pointer; padding:2px 10px; background:#fd7e14; color:#fff; border:none; border-radius:2px; flex-shrink:0; font-weight:bold;';
                    pushBtn.title = '推送到115';
                    pushBtn.onclick = (ev) => { ev.preventDefault(); ev.stopPropagation(); detailPushTo115([link], pushBtn); };
                    line.appendChild(pushBtn);
                    // 推送单条并按帖子标题重命名
                    line.appendChild(offline115MakeTitleBtn(pushBtn, [link], () => _detailTitle, '☁️✏️'));
                    cardLinkList.appendChild(line);
                });
                cardWrap.appendChild(cardLinkList);
            } else if (allMergedTexts.length === 0) {
                const empty = document.createElement('div');
                empty.style.cssText = 'color:#888; font-size:12px; text-align:center; padding:8px;';
                empty.innerText = '本页未发现资源链接';
                cardWrap.appendChild(empty);
            }

            // 插入到页面顶部
            const insertTarget = postList.parentNode || document.body;
            insertTarget.insertBefore(cardWrap, postList);
        };
        if (_detailTid) { buildExtractPopup(); }
    };

    // ================= 详情页：强制加载所有懒加载图片 =================
    const forceLoadImages = (container) => {
        const imgs = (container || document).querySelectorAll('.t_f img, .pcb img, img[file], img[zoomfile]');
        imgs.forEach(img => {
            const realSrc = img.getAttribute('file') || img.getAttribute('zoomfile');
            if (realSrc && img.src !== realSrc) {
                img.src = realSrc;
                img.removeAttribute('file');
                img.removeAttribute('zoomfile');
                img.classList.remove('lazy', 'imgzoom');
                img.removeAttribute('data-src');
                img.removeAttribute('data-original');
            }
        });
    };

    // 仅在详情页执行（非列表页）
    if (!document.querySelector('tbody[id^="normalthread_"]')) {
        // 强制加载当前所有帖子中的懒加载图片
        forceLoadImages();

        // 监听动态新增（如 AJAX 翻页加载新楼层），自动替换新图片
        const postlist = document.querySelector('#postlist');
        if (postlist) {
            const detailImgObserver = new MutationObserver((mutations) => {
                for (const m of mutations) {
                    m.addedNodes.forEach(node => {
                        if (node.nodeType === 1) {
                            if (node.tagName === 'IMG') {
                                const realSrc = node.getAttribute('file') || node.getAttribute('zoomfile');
                                if (realSrc && node.src !== realSrc) {
                                    node.src = realSrc;
                                    node.removeAttribute('file');
                                    node.removeAttribute('zoomfile');
                                    node.classList.remove('lazy', 'imgzoom');
                                }
                            } else if (node.querySelectorAll) {
                                forceLoadImages(node);
                            }
                        }
                    });
                }
            });
            detailImgObserver.observe(postlist, { childList: true, subtree: true });
        }

        initDetailPage();
    }

    // ================= 全局文字选中搜索弹窗 =================
    (() => {
        const popup = document.createElement('div');
        popup.style.cssText = 'display:none; position:fixed; z-index:200000; background:#fff; border:1px solid #ccc; border-radius:8px; box-shadow:0 4px 20px rgba(0,0,0,0.25); padding:8px;';
        document.body.appendChild(popup);

        // forumSearch / search115 / extractCode 都提到外层了，与吸顶搜索条共用一份实现
        const mkBtn = (label, bg, onClick) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.innerText = label;
            btn.style.cssText = `display:block; width:100%; padding:6px 12px; margin:2px 0; font-size:12px; cursor:pointer; background:${bg}; color:#fff; border:none; border-radius:4px; font-weight:bold; white-space:nowrap;`;
            btn.onclick = (e) => { e.stopPropagation(); onClick(); popup.style.display = 'none'; };
            return btn;
        };

        // 取划词所在帖子的标题：列表页卡片标题 / 详情页主题标题 / 兜底页面标题
        const titleOfSelection = (range) => {
            try {
                const node = range.startContainer;
                const el = node.nodeType === 1 ? node : node.parentElement;
                if (el) {
                    const row = el.closest('tbody[id^="normalthread_"]');
                    if (row) {
                        const a = findTitleLink(row);
                        if (a) return (a.textContent || '').trim();
                    }
                    const subj = el.closest('#thread_subject') || document.getElementById('thread_subject');
                    if (subj) return (subj.textContent || '').trim();
                }
            } catch (err) {}
            return document.title || '';
        };

        document.addEventListener('mouseup', (e) => {
            setTimeout(() => {
                const sel = window.getSelection();
                if (!sel || !sel.rangeCount || sel.isCollapsed) {
                    popup.style.display = 'none';
                    return;
                }
                const range = sel.getRangeAt(0);
                // 跨整页的拖选（共同祖先是 body / table）没有弹窗意义，
                // 而且 sel.toString() 把几万字拼起来本身就卡主线程，直接跳过
                const _ca = range.commonAncestorContainer;
                const _caEl = _ca.nodeType === 1 ? _ca : _ca.parentElement;
                if (!_caEl || _caEl === document.body || _caEl === document.documentElement ||
                    _caEl.tagName === 'TABLE' || _caEl.tagName === 'HTML') {
                    popup.style.display = 'none';
                    return;
                }
                const text = (sel.toString() || '').trim();
                if (!text || text.length < 2 || text.length > 200) {
                    popup.style.display = 'none';
                    return;
                }
                // 检查是否在输入框内
                const activeEl = document.activeElement;
                if (activeEl && (activeEl.tagName === 'INPUT' || activeEl.tagName === 'TEXTAREA' || activeEl.isContentEditable)) {
                    popup.style.display = 'none';
                    return;
                }
                // 不拦截右键
                if (e.button === 2) return;

                // 搜索词：选中文字里能认出番号就用它，否则退回标题里的番号，都没有就用原文
                const codeFromSel = extractCode(text);
                const code = codeFromSel || extractCode(titleOfSelection(range));
                const query = code || text;

                popup.innerHTML = '';
                if (code) {
                    const tip = document.createElement('div');
                    tip.style.cssText = 'font-size:11px; color:#666; margin:0 2px 5px; white-space:nowrap;';
                    tip.innerText = '🏷 番号：' + code + (codeFromSel ? '（来自选中文字）' : '（来自标题）');
                    tip.title = '三个按钮都会用这个番号搜索';
                    popup.appendChild(tip);
                }
                popup.appendChild(mkBtn('🔍 论坛搜索: ' + query.substring(0, 30), '#007bff', () => forumSearch(query)));
                popup.appendChild(mkBtn('🔗 115搜索: ' + query.substring(0, 30), '#21b553', () => search115(query)));
                popup.appendChild(mkBtn('🔍+🔗 论坛+115同时搜索', '#6f42c1', () => searchBoth(query)));

                // 定位弹窗在选中文字附近
                const rect = range.getBoundingClientRect();
                let top = rect.bottom + 8;
                let left = rect.left;
                if (top + 150 > window.innerHeight) top = rect.top - 160;
                if (left + 200 > window.innerWidth) left = window.innerWidth - 210;
                if (left < 5) left = 5;
                popup.style.top = top + 'px';
                popup.style.left = left + 'px';
                popup.style.display = 'block';
            }, 10);
        });

        document.addEventListener('mousedown', (e) => {
            if (!popup.contains(e.target)) popup.style.display = 'none';
        });
    })();

    bootMark('面板与按钮');
    _tBootEnd = performance.now();
})();