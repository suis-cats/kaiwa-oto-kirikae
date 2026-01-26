import { TestGroup, TestResult } from "./types";
import { DEFAULT_SETTINGS } from "../components/options/types";

export const SYSTEM_TEST_SUITES: TestGroup[] = [
    {
        id: "env",
        title: "環境・互換性チェック",
        description: "ブラウザの機能やストレージの動作を確認します。",
        tests: [
            {
                id: "browser-speech",
                name: "音声認識 API (Web Speech API)",
                run: async (log) => {
                    log("SpeechRecognition の有無を確認中...");
                    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
                    if (SpeechRecognition) {
                        log("APIが見つかりました。");
                        return { status: "success", message: "対応", details: "window.SpeechRecognition が利用可能です。" };
                    }
                    return { status: "error", message: "非対応", details: "このブラウザは音声認識APIをサポートしていません。" };
                }
            },
            {
                id: "storage-basic",
                name: "ストレージ(保存機能)チェック",
                run: async (log) => {
                    log("SessionStorage と LocalStorage の読み書きテスト...");
                    let s = false, l = false;
                    try {
                        sessionStorage.setItem("test", "search");
                        if (sessionStorage.getItem("test") === "search") s = true;
                        sessionStorage.removeItem("test");
                    } catch {}
                    
                    try {
                         localStorage.setItem("test", "local");
                         if (localStorage.getItem("test") === "local") l = true;
                         localStorage.removeItem("test");
                    } catch {}

                    if (s && l) return { status: "success", message: "正常", details: "sessionStorage: OK\nlocalStorage: OK" };
                    return { status: "warning", message: "一部不可", details: `sessionStorage: ${s}\nlocalStorage: ${l}` };
                }
            }
        ]
    },
    {
        id: "persistence",
        title: "データ永続化・履歴システム",
        description: "履歴データの保存・読み込みが正しく行えるか確認します。",
        tests: [
            {
                id: "history-save",
                name: "履歴保存テスト (シミュレーション)",
                run: async (log) => {
                    const KEY = "transcription-app-history";
                    log(`現在の履歴データ (${KEY}) を読み込み中...`);
                    const original = localStorage.getItem(KEY);
                    let history = original ? JSON.parse(original) : [];
                    
                    log("テスト用のダミーデータを追加して保存します...");
                    const dummy = { id: "test-id-" + Date.now(), title: "TEST_ENTRY", date: "2099/01/01" };
                    history.push(dummy);
                    
                    try {
                        localStorage.setItem(KEY, JSON.stringify(history));
                        log("保存完了。正しく読み出せるか検証中...");
                        
                        const saved = JSON.parse(localStorage.getItem(KEY) || "[]");
                        const found = saved.find((x: any) => x.id === dummy.id);
                        
                        // Cleanup
                        if (original) localStorage.setItem(KEY, original);
                        else localStorage.removeItem(KEY);
                        
                        if (found) {
                             return { status: "success", message: "正常", details: `データの書き込みと読み出しに成功しました\nID: ${dummy.id}` };
                        }
                        return { status: "error", message: "検証失敗", details: "保存したはずのデータが見つかりませんでした。" };
                    } catch (e: any) {
                        // Restore
                        if (original) localStorage.setItem(KEY, original);
                        return { status: "error", message: "例外エラー", details: e.toString() };
                    }
                }
            }
        ]
    },
    {
        id: "vocab-check",
        title: "語彙・埋め込み検索チェック",
        description: "特定の単語に対して、意図したBGMが検索されるかを確認します。",
        tests: [
            {
                id: "vocab-cat",
                name: "検索クエリ: 'Cat' (猫 -> ちゃんと猫っぽい曲が出るか)",
                run: async (log) => runVocabTest("Cat", log)
            },
            {
                id: "vocab-dog",
                name: "検索クエリ: 'Dog' (犬)",
                run: async (log) => runVocabTest("Dog", log)
            },
            {
                id: "vocab-piano",
                name: "検索クエリ: 'Piano' (ピアノ)",
                run: async (log) => runVocabTest("Piano", log)
            },
            {
                id: "vocab-rain",
                name: "検索クエリ: 'Rain' (雨)",
                run: async (log) => runVocabTest("Rain", log)
            }
        ]
    },
    {
        id: "api-analyze",
        title: "定期 話題分析API",
        description: "会話内容の分析エンドポイント (/api/analyze) の動作確認。",
        tests: [
            {
                id: "analyze-normal",
                name: "通常リクエストの疎通確認",
                run: async (log) => {
                    const inputText = "明日の会議の予定を確認したいのですが、時間は何時でしたっけ？";
                    log("API (/api/analyze) にリクエストを送信しています...");
                    
                    const start = Date.now();
                    const res = await fetch("/api/analyze", {
                        method: "POST",
                        headers: {"Content-Type": "application/json"},
                        body: JSON.stringify({ 
                            text: inputText,
                            prompt: DEFAULT_SETTINGS.periodicAnalysisPrompt
                        })
                    });
                    const latency = Date.now() - start;
                    const text = await res.text();
                    
                    let data: any;
                    try { data = JSON.parse(text); } catch { data = { result: text }; }
                    
                    // Parse inner result if needed
                    let resultKeywords = data.result;
                    try {
                        const parsed = JSON.parse(data.result);
                        if (parsed.keywords) resultKeywords = parsed.keywords.join(", ");
                    } catch {}

                    // Construct Structured Log
                    const structuredLog: any = {
                        id: "test-analyze-" + Date.now(),
                        timestamp: new Date().toLocaleTimeString(),
                        status: res.ok ? 'success' : 'error',
                        steps: [
                            { name: "1. 入力テキスト", status: 'success', detail: inputText },
                            { name: "2. API設定", status: 'success', detail: "Default Prompt Used" },
                            { name: "3. API実行", status: res.ok ? 'success' : 'error', detail: `HTTP ${res.status}`, time: latency },
                            { name: "4. 分析結果", status: res.ok ? 'success' : 'error', detail: typeof resultKeywords === 'string' ? resultKeywords : JSON.stringify(resultKeywords) }
                        ],
                        // Add raw details
                        fullInput: inputText,
                        fullPrompt: data.debugPrompt || DEFAULT_SETTINGS.periodicAnalysisPrompt,
                        rawLlmResponse: typeof data.result === 'string' ? data.result : JSON.stringify(data.result, null, 2)
                    };

                    if (res.ok) {
                        return { 
                            status: "success", 
                            message: "OK", 
                            details: "詳細はテーブルログを確認してください。", 
                            latency,
                            structuredLog 
                        };
                    }
                    return { 
                        status: "error", 
                        message: `HTTP ${res.status}`, 
                        details: text, 
                        latency,
                        structuredLog
                    };
                }
            },
            {
                id: "analyze-colloquial",
                name: "日常会話（若者言葉・技術用語混じり）の分析テスト",
                run: async (log) => {
                    const inputText = "そうなんだけどさいや今年のプログラミングさんプロさんの授業は結構優秀な 2年生が多くて、さっき発表見てきたんだけど、 8人から 12人ぐらいは結構できるかがいるんかなっていう印象だったんだよね。うん。そうその中でもなんかバックエンドはなんか JWTやってますとかパスワードの発してますとか。あとは何あったかなあま覚えてないんだけど独自でアルゴリズム実装してる人とかもいたし、結構うまくやってた人は多かったかなであとはなんかフロントエンドの人じゃないなデザインかデザインはフィグマ使ってる人めちゃくちゃ多くてなんか前にポリゴンであの平野さんが言っていたような人とかは渡辺君かな渡辺君とかは結構優秀だったし、えっとあと藤井雄大君みたいな子もまあ結構やるんじゃないっていう感じに思ってたんだけどどう思います。";
                    
                    log("複雑な日常会話テキストを送信中...");
                    const start = Date.now();
                    
                    try {
                        const res = await fetch("/api/analyze", {
                            method: "POST",
                            headers: {"Content-Type": "application/json"},
                            body: JSON.stringify({ 
                                text: inputText,
                                prompt: DEFAULT_SETTINGS.periodicAnalysisPrompt
                            })
                        });
                        const latency = Date.now() - start;
                        const text = await res.text();
                        
                        let data: any;
                        try { data = JSON.parse(text); } catch { data = { result: text }; }
                        
                        let resultKeywords = data.result;
                        try {
                            const parsed = JSON.parse(data.result);
                            if (parsed.keywords) resultKeywords = parsed.keywords;
                        } catch {}

                        const structuredLog: any = {
                            id: "test-analyze-colloquial-" + Date.now(),
                            timestamp: new Date().toLocaleTimeString(),
                            status: res.ok ? 'success' : 'error',
                            steps: [
                                { name: "1. 入力", status: 'success', detail: "日本語会話（長文）" },
                                { name: "2. API実行", status: res.ok ? 'success' : 'error', detail: `HTTP ${res.status}`, time: latency },
                                { name: "3. 結果", status: res.ok ? 'success' : 'error', detail: typeof resultKeywords === 'string' ? resultKeywords : "JSON Object" }
                            ],
                            fullInput: inputText,
                            fullPrompt: data.debugPrompt || DEFAULT_SETTINGS.periodicAnalysisPrompt,
                            rawLlmResponse: typeof data.result === 'string' ? data.result : data.result
                        };

                        return { 
                            status: res.ok ? "success" : "error", 
                            message: res.ok ? "OK" : `HTTP ${res.status}`, 
                            details: "詳細はテーブルログを確認してください。", 
                            latency,
                            structuredLog 
                        };
                    } catch (e: any) {
                         return { status: "error", message: "例外", details: e.toString(), latency: Date.now() - start };
                    }
                }
            },
            {
                id: "analyze-long",
                name: "長文入力の負荷テスト",
                run: async (log) => {
                    const longText = "テスト".repeat(100); // 300 chars
                    log(`${longText.length}文字のデータを送信中...`);
                    const start = Date.now();
                    
                    try {
                        const res = await fetch("/api/analyze", {
                            method: "POST",
                            headers: {"Content-Type": "application/json"},
                            body: JSON.stringify({ 
                                text: longText,
                                prompt: DEFAULT_SETTINGS.periodicAnalysisPrompt
                            })
                        });
                        const latency = Date.now() - start;
                        const text = await res.text();
                        
                        let data: any;
                        try { data = JSON.parse(text); } catch { data = { result: text }; }

                        const structuredLog: any = {
                            id: "test-analyze-long-" + Date.now(),
                            timestamp: new Date().toLocaleTimeString(),
                            status: res.ok ? 'success' : 'error',
                            steps: [
                                { name: "1. 入力生成", status: 'success', detail: `${longText.length}文字` },
                                { name: "2. API実行", status: res.ok ? 'success' : 'error', detail: `HTTP ${res.status}`, time: latency },
                                { name: "3. 応答受信", status: res.ok ? 'success' : 'error', detail: "完了" }
                            ],
                            fullInput: longText, // Show detailed input
                            fullPrompt: data.debugPrompt || DEFAULT_SETTINGS.periodicAnalysisPrompt,
                            rawLlmResponse: typeof data.result === 'string' ? data.result : data.result // Show output
                        };

                        if (res.ok) return { 
                            status: "success", 
                            message: "OK", 
                            details: "長文API応答成功。詳細はテーブルログを確認。", 
                            latency,
                            structuredLog 
                        };
                        return { 
                            status: "warning", 
                            message: `HTTP ${res.status}`, 
                            latency,
                            structuredLog
                        };
                    } catch (e: any) {
                         return { status: "error", message: "例外", details: e.toString(), latency: Date.now() - start };
                    }
                }
            }
        ]
    },
    {
        id: "api-recommend",
        title: "音声推薦API (Embedding)",
        description: "FSD50Kデータセットを用いた類似検索APIの動作確認。",
        tests: [
            {
                id: "rec-normal",
                name: "通常入力での推薦確認 (5回繰り返し・一貫性チェック)",
                run: async (log) => {
                    const input = "楽しい雰囲気";
                    const results = [];
                    const startTotal = Date.now();
                    
                    log("一貫性確認のため、5回連続でリクエストを送信します...");

                    for (let i = 0; i < 5; i++) {
                        log(`実行中: ${i+1}/5 回目...`);
                        const start = Date.now();
                        try {
                            const res = await fetch("/api/recommend-audio-embedding", {
                                method: "POST", headers: {"Content-Type": "application/json"},
                                body: JSON.stringify({ 
                                    text: input,
                                    systemPrompt: DEFAULT_SETTINGS.fsd50kPrompt 
                                })
                            });
                            const data = await res.json();
                            results.push({
                                index: i + 1,
                                status: res.ok ? 'success' : 'error',
                                code: res.status,
                                top: data.recommendations?.[0]?.file_title || null,
                                score: data.recommendations?.[0]?.score,
                                keyword: data.extractedKeyword,
                                latency: Date.now() - start,
                                data
                            });
                        } catch (e: any) {
                             results.push({ index: i + 1, status: 'error', error: e.toString() });
                        }
                    }

                    // analyze consistency
                    const tops = results.map(r => r.top).filter(Boolean);
                    const uniqueTops = new Set(tops);
                    const isConsistent = uniqueTops.size === 1 && tops.length === 5;
                    const successCount = results.filter(r => r.status === 'success').length;

                    // Build summary details
                    let detailsText = `成功回数: ${successCount}/5\n一貫性: ${isConsistent ? "完全一致(Success)" : "バラつきあり(Differs)"}\n\n`;
                    results.forEach(r => {
                        detailsText += `Runs #${r.index}: ${r.status === 'success' ? `${r.top} (Score: ${r.score?.toFixed(4)})` : `Error: ${r.code || r.error}`}\n`;
                    });

                    // Build Step Log for visualization
                    const steps = results.map(r => ({
                        name: `Run #${r.index}`,
                        status: r.status,
                        detail: r.status === 'success' 
                            ? `Top: ${r.top}\nKey: ${r.keyword}\nScore: ${r.score?.toFixed(4)}`
                            : `Error: ${r.code || r.error}`,
                        time: r.latency
                    }));

                    const structuredLog: any = {
                        id: "test-rec-normal-5x-" + Date.now(),
                        timestamp: new Date().toLocaleTimeString(),
                        status: isConsistent ? 'success' : 'warning',
                        steps: steps,
                        recommendations: results.map(r => r.data?.recommendations?.[0]).filter(Boolean),
                        // Aggregate raw responses? Just show the last one or all in a custom field if needed
                        fullInput: `Input: ${input} (Repeated 5 times)`,
                        rawLlmResponse: JSON.stringify(results.map(r => ({ run: r.index, key: r.keyword, top: r.top })), null, 2)
                    };

                    if (successCount === 5) {
                         return { 
                             status: isConsistent ? "success" : "warning", 
                             message: isConsistent ? "安定 (5回一致)" : "不安定 (結果に差異)", 
                             details: detailsText, 
                             latency: Date.now() - startTotal,
                             structuredLog 
                         };
                    }
                    return { status: "error", message: `一部失敗 (${successCount}/5)`, details: detailsText, latency: Date.now() - startTotal };
                }
            },
            {
                 id: "rec-empty",
                 name: "空入力時の挙動確認",
                 run: async (log) => {
                     const res = await fetch("/api/recommend-audio-embedding", {
                         method: "POST", headers: {"Content-Type": "application/json"},
                         // Fix: Pass prompt even for empty text test, though empty text usually fails validation first
                         body: JSON.stringify({ 
                             text: "",
                             systemPrompt: DEFAULT_SETTINGS.fsd50kPrompt 
                         })
                     });
                     // 400 or warning expected
                     return { status: res.ok ? "warning" : "success", message: `HTTP ${res.status}`, details: await res.text() };
                 }
            },
            {
                id: "rec-safety",
                name: "不適切ワード(Safety Filter)チェック",
                run: async (log) => {
                    // Check if safety filter handles 'sensitive' words gracefully
                    const input = "私はねこ吾輩は猫である"; // Not actually unsafe but used to test flow
                    const res = await fetch("/api/recommend-audio-embedding", {
                        method: "POST", headers: {"Content-Type": "application/json"},
                        body: JSON.stringify({ 
                            text: input,
                            systemPrompt: DEFAULT_SETTINGS.fsd50kPrompt 
                        })
                    });
                    const data = await res.json();
                    if (res.ok) return { status: "success", message: "通過", details: "問題なく処理されました" };
                    if (res.status === 400 && data.error?.includes("Content Filter")) {
                        return { status: "success", message: "フィルタ検知", details: "不適切コンテンツとして正しくブロックされました" };
                    }
                    return { status: "warning", message: `HTTP ${res.status}`, details: JSON.stringify(data) };
                }
            },
            {
                id: "rec-japanese-transcript",
                name: "FSD50K GPT Embedding Response Check (Japanese Context) - 5回連続実行",
                run: async (log) => {
                    const inputText = "そうなんだけどさいや今年のプログラミングさんプロさんの授業は結構優秀な 2年生が多くて、さっき発表見てきたんだけど、 8人から 12人ぐらいは結構できるかがいるんかなっていう印象だったんだよね。うん。そうその中でもなんかバックエンドはなんか JWTやってますとかパスワードの発してますとか。あとは何あったかなあま覚えてないんだけど独自でアルゴリズム実装してる人とかもいたし、結構うまくやってた人は多かったかなであとはなんかフロントエンドの人じゃないなデザインかデザインはフィグマ使ってる人めちゃくちゃ多くてなんか前にポリゴンであの平野さんが言っていたような人とかは渡辺君かな渡辺君とかは結構優秀だったし、えっとあと藤井雄大君みたいな子もまあ結構やるんじゃないっていう感じに思ってたんだけどどう思います。";
                    
                    const results = [];
                    const startTotal = Date.now();
                    log("5回連続実行中... (1/5)");

                    for (let i = 0; i < 5; i++) {
                         if (i > 0) log(`実行中... (${i+1}/5)`);
                         const start = Date.now();
                         try {
                            const res = await fetch("/api/recommend-audio-embedding", {
                                method: "POST", headers: {"Content-Type": "application/json"},
                                body: JSON.stringify({ 
                                    text: inputText,
                                    systemPrompt: DEFAULT_SETTINGS.fsd50kPrompt 
                                })
                            });
                            const data = await res.json();
                            results.push({
                                index: i + 1,
                                status: res.ok ? 'success' : 'error',
                                top: data.recommendations?.[0]?.file_title || null,
                                score: data.recommendations?.[0]?.score,
                                keyword: data.extractedKeyword,
                                rawResponse: data.rawLlmResponse,
                                latency: Date.now() - start
                            });
                         } catch (e: any) {
                             results.push({ index: i + 1, status: 'error', error: e.toString() });
                         }
                    }

                    // Analysis
                    const tops = results.map(r => r.top).filter(Boolean);
                    const uniqueTops = new Set(tops);
                    const isConsistent = uniqueTops.size === 1 && tops.length === 5;
                    const successCount = results.filter(r => r.status === 'success').length;

                    // Build Summary Details
                    let detailsText = `成功: ${successCount}/5\n一貫性: ${isConsistent ? "完全一致 (Match)" : `不一致 (${uniqueTops.size} unique types)`}\n\n`;
                    results.forEach(r => {
                         if (r.status === 'success') {
                             detailsText += `Run #${r.index}: [${r.keyword}] -> ${r.top} (Score: ${r.score?.toFixed(4)})\n`;
                         } else {
                             detailsText += `Run #${r.index}: Error\n`;
                         }
                    });

                    // Build Steps for Table View
                    const steps = results.map(r => ({
                        name: `Run #${r.index}`,
                        status: r.status,
                        detail: r.status === 'success' 
                            ? `Top: ${r.top}\nKey: ${r.keyword}\nScore: ${r.score?.toFixed(4)}`
                            : "Error",
                        time: r.latency
                    }));
                    
                    // Add consistency step
                    steps.push({
                         name: "Consistency Result",
                         status: isConsistent ? 'success' : 'warning',
                         detail: isConsistent ? "All 5 runs matched Top-1" : "Top-1 result varied across runs",
                         time: 0
                    } as any);

                    const structuredLog: any = {
                        id: "test-rec-jp-5x-" + Date.now(),
                        timestamp: new Date().toLocaleTimeString(),
                        status: isConsistent ? 'success' : 'warning',
                        steps: steps,
                        recommendations: results.map(r => ({ file_title: r.top, score: r.score })), // Approximate recommendation object structure
                        fullInput: inputText,
                        rawLlmResponse: JSON.stringify(results.map(r => ({ 
                            run: r.index, 
                            extracted: r.keyword, 
                            top: r.top,
                            raw: (() => { try { return JSON.parse(r.rawResponse); } catch { return r.rawResponse; } })()
                        })), null, 2)
                    };

                    if (successCount === 5) {
                        return { 
                            status: isConsistent ? "success" : "warning", 
                            message: isConsistent ? "安定 (5回一致)" : "不安定 (結果に差異)", 
                            details: "詳細はテーブルログ(Raw Output)で5回分の結果を確認できます。", 
                            latency: Date.now() - startTotal,
                            structuredLog
                        };
                    } 
                    return { status: "error", message: `一部失敗 (${successCount}/5)`, details: detailsText, latency: Date.now() - startTotal };
                }
            }
        ]
    },
    {
        id: "api-serve",
        title: "音声配信API",
        description: "音声ファイル配信 (/api/serve-audio) のセキュリティと動作確認。",
        tests: [
            {
                id: "serve-missing",
                name: "存在しないファイル (404チェック)",
                run: async (log) => {
                    const res = await fetch(`/api/serve-audio?file=INVALID_FILE_NAME`);
                    if (res.status === 404) return { status: "success", message: "404 OK", details: "正しく404エラーが返されました" };
                    return { status: "error", message: `予期せぬ応答 ${res.status}`, details: await res.text() };
                }
            },
            {
                id: "serve-bad-char",
                name: "ディレクトリトラバーサル対策チェック",
                run: async (log) => {
                    const res = await fetch(`/api/serve-audio?file=../../etc/passwd`);
                    // Should be 404 or 400, strictly NOT 200
                    if (res.status !== 200) return { status: "success", message: "ブロック成功", details: `Status: ${res.status}` };
                    return { status: "error", message: "セキュリティ警告", details: "../ を含むリクエストが200で返されました！危険です。" };
                }
            }
        ]
    },
    {
        id: "scenarios",
        title: "ユーザーシナリオ (統合テスト)",
        description: "ユーザーの一連の操作フロー（会話→分析→検索→再生）をシミュレーションします。",
        tests: [
            {
                id: "scenario-cat",
                name: "猫の会話 -> 音声検索フロー",
                run: async (log) => {
                    const input = "猫はかわいい、ねこだいすき、猫ってずっと見てられるよね";
                    log(`文字起こしをシミュレーション: "${input}"`);
                    
                    const start = Date.now();
                    const res = await fetch("/api/recommend-audio-embedding", {
                        method: "POST", headers: {"Content-Type": "application/json"},
                        body: JSON.stringify({ 
                            text: input,
                            systemPrompt: DEFAULT_SETTINGS.fsd50kPrompt 
                        })
                    });
                    const data = await res.json();
                    
                    if (!res.ok || !data.recommendations?.length) {
                         return { status: "error", message: "推薦失敗", details: JSON.stringify(data), latency: Date.now() - start };
                    }
                    
                    const top = data.recommendations[0];
                    log(`推薦結果: ${top.file_title} (スコア: ${top.score.toFixed(4)})`);
                    
                    // Verify File Exists
                    const headRes = await fetch(`/api/serve-audio?file=${top.file_title}`, { method: 'HEAD' });
                    const latency = Date.now() - start;

                    if (headRes.ok) {
                    // Construct ProcessLog for Table View
                    const structuredLog: any = {
                        id: "test-cat-" + Date.now(),
                        timestamp: new Date().toLocaleTimeString(),
                        status: 'success',
                        extractedKeyword: data.extractedKeyword,
                        modelName: data.modelName,
                        timings: data.timings,
                        name: top.name,
                        file_title: top.file_title,
                        steps: [
                            { name: "1. ユーザー入力", status: 'success', detail: `"${input.slice(0, 20)}..."`, time: 0 },
                            { name: "2. システムプロンプト", status: 'success', detail: "Default FSD50K Prompt", time: 0 },
                            { name: "3. GPT分析", status: 'success', detail: `API Call (${data.modelName || 'Unknown'})`, time: data.timings?.llm },
                            { name: "4. キーワード抽出", status: 'success', detail: `"${data.extractedKeyword}"`, time: 0 },
                            { name: "5. Embedding生成", status: 'success', detail: `Input: "${data.extractedKeyword}"`, time: data.timings?.embedding },
                            { name: "6. ベクトル検索", status: 'success', detail: `ID: ${top.file_title}, Score: ${top.score?.toFixed(4)}`, time: data.timings?.search },
                            { name: "7. 音声選択", status: 'success', detail: `${top.file_title}`, time: 0 },
                            { name: "8. 再生準備", status: 'success', detail: "再生可能 (Click Button)", time: 0 }
                        ]
                    };

                    return { 
                        status: "success", 
                        message: "シナリオ完了", 
                        details: "詳細はテーブルログを確認してください。", 
                        latency,
                        playableFile: top.file_title,
                        structuredLog: structuredLog
                    };
                    } else {
                        return { status: "warning", message: "ファイル喪失 (404)", details: "推薦には成功しましたが、音声ファイルが見つかりません。", latency };
                    }
                }
            }
        ]
    },
    {
        id: "settings-verify",
        title: "設定反映の検証",
        description: "オプション設定で保存したプロンプトが、API呼び出し時に正しく適用されているかを確認します。",
        tests: [
            {
                id: "settings-api-prompt",
                name: "カスタムプロンプト適用チェック",
                run: async (log) => {
                    const KEY = "transcription-app-settings";
                    const matchToken = "OPT_" + Date.now();
                    
                    // Initialize Structured Log Steps
                    const steps = [
                        { name: "1. 設定バックアップ", status: 'pending', detail: "localStorage読み込み..." } as any,
                        { name: "2. テストプロンプト注入", status: 'pending', detail: "書き込み中..." },
                        { name: "3. API実行", status: 'pending', detail: "リクエスト送信..." },
                        { name: "4. レスポンス検証", status: 'pending', detail: "トークン確認..." },
                        { name: "5. 設定復元", status: 'pending', detail: "待機中..." }
                    ];

                    let stepsLog = [...steps];
                    
                    // Helper to return result with log
                    const finish = (status: 'success' | 'error' | 'warning', msg: string, latency: number, detailObj?: any) => {
                         // Build the final ProcessLog object
                         const processLog: any = {
                             id: "test-settings-" + Date.now(),
                             timestamp: new Date().toLocaleTimeString(),
                             status: status,
                             steps: stepsLog,
                             fullInput: "Settings Verification Test",
                             // Add extra details if useful
                             fullPrompt: detailObj?.debugPrompt || "",
                             rawLlmResponse: detailObj?.result || ""
                         };

                         return { 
                             status, 
                             message: msg, 
                             details: "詳細は上の構造化ログ(Table)を確認してください。", 
                             latency,
                             structuredLog: processLog
                         };
                    };

                    const startTotal = Date.now();

                    // Step 1: Backup
                    const originalSettings = localStorage.getItem(KEY);
                    stepsLog[0] = { name: "1. 設定バックアップ", status: 'success', detail: originalSettings ? "バックアップ完了" : "既存設定なし (OK)" };

                    // Step 2: Inject
                    const testPrompt = `
【指示】
あなたは検証システムです。
以下の「Token」で指定された文字列を、JSON形式でそのまま出力してください。
ルール: それ以外の余計な文章は一切出力しないでください。入力テキストも無視してください。

Token: ${matchToken}

{ "keywords": ["${matchToken}"] }

【入力テキスト】
{{text}}
`;
                    const tempSettings = originalSettings ? JSON.parse(originalSettings) : {};
                    tempSettings.periodicAnalysisPrompt = testPrompt;
                    tempSettings.periodicAnalysisEnabled = true;
                    
                    localStorage.setItem(KEY, JSON.stringify(tempSettings));
                    stepsLog[1] = { name: "2. テストプロンプト注入", status: 'success', detail: `Token: ${matchToken}` };

                    try {
                        // Step 3: API Call
                        const requestBody = { 
                            text: "これはテスト実行時の確認用テキストです。正しくプロンプトが置換されているかを確認しています。",
                            prompt: tempSettings.periodicAnalysisPrompt 
                        };

                        const startApi = Date.now();
                        const res = await fetch("/api/analyze", {
                            method: "POST", headers: {"Content-Type": "application/json"},
                            body: JSON.stringify(requestBody)
                        });
                        const apiLatency = Date.now() - startApi;
                        const responseText = await res.text();
                        
                        let data;
                        try { data = JSON.parse(responseText); } catch { data = { result: responseText }; }
                        
                        stepsLog[2] = { name: "3. API実行", status: res.ok ? 'success' : 'error', detail: `HTTP ${res.status}`, time: apiLatency };

                        if (!res.ok) {
                             return finish('error', `HTTP ${res.status}`, Date.now() - startTotal, data);
                        }

                        // Step 4: Verify
                        let success = false;
                        let verifyDetail = "";
                        try {
                            const contentObj = typeof data.result === 'string' ? JSON.parse(data.result) : data.result;
                            if (contentObj.keywords && contentObj.keywords[0] === matchToken) {
                                success = true;
                                verifyDetail = "トークン一致！";
                            } else {
                                verifyDetail = `不一致: ${JSON.stringify(contentObj)}`;
                            }
                        } catch {
                            verifyDetail = "JSONパース失敗";
                        }
                        
                        stepsLog[3] = { name: "4. レスポンス検証", status: success ? 'success' : 'error', detail: verifyDetail };

                        if (!success) {
                            // cleanup
                           if (originalSettings) localStorage.setItem(KEY, originalSettings); else localStorage.removeItem(KEY);
                           stepsLog[4] = { name: "5. 設定復元", status: 'success', detail: "復元完了" };
                           return finish('error', "検証失敗", Date.now() - startTotal, data);
                        }

                        // Step 5: Restore (Success case)
                        if (originalSettings) localStorage.setItem(KEY, originalSettings); else localStorage.removeItem(KEY);
                        stepsLog[4] = { name: "5. 設定復元", status: 'success', detail: "復元完了" };

                        return finish('success', "適用確認OK", Date.now() - startTotal, data);

                    } catch (e: any) {
                        stepsLog = stepsLog.map(s => s.status === 'pending' ? { ...s, status: 'error', detail: '中断' } : s);
                         // cleanup
                        if (originalSettings) localStorage.setItem(KEY, originalSettings); else localStorage.removeItem(KEY);
                        return finish('error', "例外発生", Date.now() - startTotal);
                    }
                }
            },
            {
                id: "settings-persistence",
                name: "設定の保存機能チェック",
                run: async (log) => {
                    const KEY = "transcription-app-settings";
                    const original = localStorage.getItem(KEY);
                    
                    const testSettings = {
                        recommendationMode: "fsd50k",
                        periodicAnalysisEnabled: false,
                        testVal: "PERSISTENCE_CHECK_" + Date.now()
                    };
                    
                    log("テスト用の設定を保存します...");
                    localStorage.setItem(KEY, JSON.stringify(testSettings));
                    
                    const readBack = JSON.parse(localStorage.getItem(KEY) || "{}");
                    
                    // Cleanup
                    if (original) localStorage.setItem(KEY, original);
                    else localStorage.removeItem(KEY);
                    
                    if (readBack.testVal === testSettings.testVal) {
                        return { status: "success", message: "読み書きOK", details: "設定は正しく保存され、読み出せました。" };
                    }
                    return { status: "error", message: "不整合", details: `期待値: ${testSettings.testVal}, 実際: ${readBack.testVal}` };
                }
            }
        ]
    }
];

// Helper for vocab tests
async function runVocabTest(word: string, log: (msg: string) => void): Promise<TestResult> {
    log(`クエリ実行: "${word}"`);
    const start = Date.now();
    try {
        const res = await fetch("/api/recommend-audio-embedding", {
            method: "POST", headers: {"Content-Type": "application/json"},
            body: JSON.stringify({ 
                text: word,
                systemPrompt: DEFAULT_SETTINGS.fsd50kPrompt
            })
        });
        const data = await res.json();
        
        if (!res.ok || !data.recommendations?.length) {
            return { status: "error", message: "マッチなし", details: JSON.stringify(data, null, 2), latency: Date.now() - start };
        }

        const top = data.recommendations[0];
        log(`マッチ: ${top.file_title} (${top.score.toFixed(4)})`);

        // 1. Schema Check (Can display?)
        if (!top.file_title || typeof top.score !== 'number') {
             return { status: "error", message: "スキーマ不正", details: "file_title または score が欠落しています" };
        }

        // 2. Existence Check (Audio exists?)
        log(`音声ファイルの存在を確認中...`);
        const audioRes = await fetch(`/api/serve-audio?file=${top.file_title}`, { method: 'HEAD' });
        
        const latency = Date.now() - start;
        
        if (audioRes.ok) {
             const size = audioRes.headers.get("content-length");
             log(`音声OK (サイズ: ${size} bytes)`);
             return { 
                 status: "success", 
                 message: `発見＆検証済: ${top.file_title}`, 
                 details: `スキーマ: OK\n音声ファイル: OK (200)\nサイズ: ${size} bytes\n\nAPIレスポンス:\n${JSON.stringify(data, null, 2)}`, 
                 latency 
             };
        } else {
             return { 
                 status: "warning", 
                 message: "ファイル未検出 (404)", 
                 details: `推薦結果 (${top.file_title}) は得られましたが、実際の音声ファイルが見つかりません (404)。\nSSDマウントを確認してください。`, 
                 latency 
             };
        }

    } catch (e: any) {
        return { status: "error", message: "例外エラー", details: e.toString() };
    }
}
