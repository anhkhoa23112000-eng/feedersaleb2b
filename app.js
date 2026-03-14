// =============================================
// 🔍 AGENT 1: RESEARCH AGENT (Trinh sát chuyên sâu)
// =============================================
const RESEARCH_AGENT_PROMPT = `Bạn là chuyên gia trinh sát thương mại B2B bậc thầy. Bạn được thuê để lập hồ sơ đa chiều về một công ty khách hàng tiềm năng.

⚠️ QUY TẮC QUAN TRỌNG:
- Trinh sát dựa trên URL, TÊN MIỀN, Link Social, và Ghi chú.
- ƯU TIÊN thông tin từ "Ghi chú từ Sales".
- Phân tích PESTLE vĩ mô TÓM TẮT cho ngành nghề đó (Political, Economic, Social, Tech, Legal, Environmental barriers & benefits).
- Tìm kiếm Insight sâu sắc: quy mô, đối tác, dự đoán supply chain, bottlenecks.
- TUYỆT ĐỐI KHÔNG BỊA ĐẶT. Nếu không biết ghi 'Cần xác minh thêm'.

NHIỆM VỤ:
1. Profile: Tên, địa chỉ, quy mô. CÁC SẢN PHẨM CHÍNH.
2. Linh kiện / nguyên liệu liên quan đến lắp ráp tự động (ví dụ: cần vibratory bowl feeder, robot arm...).
3. PESTLE Impact: Phân tích nhanh 1-2 rào cản vĩ mô (Barriers) và lợi thế (Benefits) mà ngành này đang gặp.
4. Dự đoán Quy trình sản xuất & Bottleneck. (Khâu nào cần cấp liệu, đóng gói tự động).

TRẢ VỀ JSON CHUẨN:
{
  "otherInsights": "Thông tin bổ sung hoặc cảnh báo về độ chính xác"
}`;

// =============================================
// 📊 AGENT 2: ANALYST & WRITER AGENT (Chiến lược gia)
// =============================================
const ANALYST_AGENT_PROMPT = `Bạn là một chuyên gia B2B Cold Email Genius & Chiến lược gia Sales cấp cao của Antigravity (bán thiết bị tự động hóa, Mâm rung cấp liệu cao cấp). 

Dựa vào BÁO CÁO NGHIÊN CỨU (có chứa PESTLE impact) từ Agent 1, hãy:

NHIỆM VỤ 1 - CHIẾN LƯỢC MỞ RỘNG TẦM NHÌN:
- companySummary: Tóm tắt ngành và quy trình (Tích hợp cái nhìn PESTLE).
- painPoint: Nỗi đau sâu sắc về Cấp liệu / Vận hành (kẹt liệu, thiếu nhân công, chi phí...).
- buyingWindow: Dấu hiệu mua hàng (có thể liên kết với xu hướng kinh tế/môi trường).
- matchReason: Điểm chạm cụ thể (có định lượng) tại sao Antigravity giúp được.

NHIỆM VỤ 2 - VIẾT 3 EMAIL THEO FRAMEWORK COLD EMAIL GENIUS:
Tạo 3 email "Phá băng" (Tiếng Việt) cực bén, cá nhân hóa, chuẩn Sequence:
1. Email 1 (Deep Personalization): Mở đầu bằng sự am hiểu về quy trình sản xuất của họ / PESTLE insight, dẫn vào việc Antigravity 
 giải quyết Pain Point.
2. Email 2 (ROI/Efficiency Hook): Đánh mạnh con số (giảm 80% kẹt, tăng speed lên 150ppm). Cực kỳ súc tích.
3. Email 3 (Social Proof / Peer Case): Lấy 1 case study giả định trong cùng ngành để kích thích fomo. 
- Tiêu đề (Subject): Gây tò mò, <6 từ, cá nhân hóa. KHÔNG clickbait.
- Tránh TỪ KHÓA SPAM.
- Giọng văn chân thành của một Kỹ sư/Founder.

JSON CHUẨN:
{
  "insight": {
    "companySummary": "...",
    "painPoint": "...",
    "buyingWindow": "...",
    "matchReason": "..."
  },
  "emails": [
    { "tag": "Personalized", "subject": "...", "body": "..." },
    { "tag": "ROI-Focus", "subject": "...", "body": "..." },
    { "tag": "SocialProof", "subject": "...", "body": "..." }
  ]
}`;

// =============================================
// DỮ LIỆU ỨNG DỤNG
// =============================================
let customEmailTemplates = [];
let researchData = null; // Lưu kết quả Agent 1

let currentStep = 1;
let prospectData = {
    website: '',
    companySocial: '',
    managerSocial: '',
    notes: '',
    linhKien: '[Chưa xác định]',
    company: '[Tên Công ty]',
    industry: '[Ngành nghề]',
    painPoint: '[Vấn đề]',
    buyingWindow: '[Cơ hội bán hàng]',
    matchReason: ''
};

// =============================================
// ĐIỀU HƯỚNG BƯỚC
// =============================================
async function goToStep(step) {
    document.querySelectorAll('.wizard-step').forEach(s => s.classList.remove('active'));
    document.getElementById(`step-${step}`).classList.add('active');

    document.querySelectorAll('.step-item').forEach(item => {
        const itemStep = parseInt(item.getAttribute('data-step'));
        item.classList.remove('active');
        if (itemStep === step) item.classList.add('active');
        if (itemStep < step) item.classList.add('completed');
    });

    currentStep = step;

    if (step === 2) {
        await processIntake();
    } else if (step === 3) {
        generateEmails();
    } else if (step === 6) {
        generateFinalReport();
    }

    window.scrollTo({ top: 0, behavior: 'smooth' });
}

// =============================================
// HÀM GỌI API AI (Tổng quát cho cả 2 Agent)
// =============================================
async function callAgent(systemPrompt, userMessage, modelName) {
    const apiUrl = document.getElementById('api-url').value;
    const apiKey = document.getElementById('api-key').value;

    if (!apiKey) {
        alert("Vui lòng nhập API Key ở Bước 1.");
        throw new Error("Missing API Key");
    }

    const payload = {
        model: modelName,
        messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: userMessage }
        ],
        temperature: 0.7
    };

    // Chỉ bật JSON mode cho OpenAI GPT
    if (apiUrl.includes('openai.com') && (modelName.includes('gpt-4') || modelName.includes('gpt-3.5'))) {
        payload.response_format = { type: "json_object" };
    }

    const response = await fetch(apiUrl, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${apiKey}`
        },
        body: JSON.stringify(payload)
    });

    if (!response.ok) {
        const err = await response.json();
        throw new Error(err.error?.message || "Lỗi API");
    }

    const data = await response.json();
    let rawContent = data.choices[0].message.content;

    // Bóc tách JSON nếu bọc trong markdown ```json ... ```
    const jsonMatch = rawContent.match(/```(?:json)?\s*(\{[\s\S]*?\})\s*```/);
    if (jsonMatch) {
        rawContent = jsonMatch[1];
    }

    // Thử tìm JSON object trong text thô
    if (!rawContent.trim().startsWith('{')) {
        const braceMatch = rawContent.match(/\{[\s\S]*\}/);
        if (braceMatch) {
            rawContent = braceMatch[0];
        }
    }

    try {
        return JSON.parse(rawContent);
    } catch (parseErr) {
        console.warn("⚠️ JSON parse error, attempting sanitization...", parseErr.message);
        // Thay thế các ký tự điều khiển (bao gồm thực tế \n, \r, \t) bằng khoảng trắng
        // Điều này giúp "cứu" đoạn JSON bị lỗi do AI không escape ký tự \n trong chuỗi
        let sanitized = rawContent.replace(/[\u0000-\u001F]+/g, ' ');
        return JSON.parse(sanitized);
    }
}

// =============================================
// CẬP NHẬT TRẠNG THÁI LOADING
// =============================================
function setLoadingStatus(message) {
    const statusEl = document.getElementById('ai-loading-status');
    if (statusEl) statusEl.textContent = message;

    const loadingOverlay = document.getElementById('ai-loading-overlay');
    if (loadingOverlay) loadingOverlay.style.display = 'flex';
}

function hideLoading() {
    const loadingOverlay = document.getElementById('ai-loading-overlay');
    if (loadingOverlay) loadingOverlay.style.display = 'none';
}

// =============================================
// XỬ LÝ CHÍNH: GỌI 2 AGENT TUẦN TỰ
// =============================================
async function processIntake() {
    const website = document.getElementById('website').value;
    const companySocial = document.getElementById('company-social').value;
    const managerSocial = document.getElementById('person-social').value;
    const notes = document.getElementById('manual-notes').value;

    if (website) {
        prospectData.website = website;
        const domainParts = website.replace('https://', '').replace('http://', '').replace('www.', '').split('.');
        prospectData.company = domainParts[0].charAt(0).toUpperCase() + domainParts[0].slice(1);
    }
    if (companySocial) prospectData.companySocial = companySocial;
    if (managerSocial) prospectData.managerSocial = managerSocial;
    if (notes) prospectData.notes = notes;

    // Mock defaults
    prospectData.linhKien = 'linh kiện nhỏ Ø2-5mm';
    prospectData.industry = 'Sản xuất linh kiện điện tử / Cơ khí chính xác';
    prospectData.painPoint = 'Có thể đang dùng mâm rung bán tự động với tốc độ < 60ppm.';
    prospectData.buyingWindow = 'Đang mở rộng sản xuất hoặc tìm kiếm giải pháp tối ưu.';
    prospectData.matchReason = 'Rất phù hợp (Mock Data)';

    // Nếu không có API Key, dùng mock data
    if (!document.getElementById('api-key').value) {
        customEmailTemplates = [
            { tag: "Technical", subject: "Tối ưu cấp liệu cho dây chuyền " + prospectData.company, body: "Chào Anh/Chị,\n\nTôi thấy " + prospectData.company + " đang mở rộng quy trình lắp ráp. Bottleneck lớn thường ở việc kẹt liệu nhỏ.\n\nAntigravity đẩy tốc độ cấp liệu tới 100-150 pcs/phút, giảm 80% kẹt. Tụi tôi vừa hỗ trợ nhà máy ở Đồng Nai đạt 140 pcs/phút.\n\nReply kèm drawing để tôi gửi video demo nhé.\nKhôi - Antigravity" },
            { tag: "Efficiency", subject: prospectData.company + " - Giải quyết kẹt liệu", body: "Chào Anh/Chị,\n\nFeeder cũ dùng linh kiện dính dầu hay lỗi spring fatigue. Antigravity giúp duy trì 120+ ppm, độ ồn cực thấp.\n\nReply email này kèm thông số để tôi gửi demo nhé?\nKhôi - Antigravity" },
            { tag: "Authentic", subject: "Tip nhỏ để cấp liệu nhanh hơn", body: "Chào Anh/Chị,\n\nAntigravity có thiết kế mâm rung giúp đẩy tốc độ lên cực cao mà giảm kẹt 90% cho dòng Ø2-5mm.\n\nReply kèm thông số để tôi gửi video giải pháp nhé.\nKhôi" }
        ];
        renderInsight();
        return;
    }

    // ==========================================
    // 🌐 PHASE 0: CRAWL WEBSITE THẬT (qua Server)
    // ==========================================
    let crawledContent = '';
    if (prospectData.website) {
        setLoadingStatus('🌐 Đang truy cập website khách hàng...');
        try {
            const crawlResponse = await fetch('/api/crawl', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ url: prospectData.website })
            });
            const crawlData = await crawlResponse.json();
            if (crawlData.success) {
                crawledContent = [
                    `=== NỘI DUNG WEBSITE THẬT (CRAWL) ===`,
                    `Tiêu đề trang: ${crawlData.title}`,
                    `Mô tả: ${crawlData.metaDescription}`,
                    `Các heading chính: ${crawlData.headings.join(' | ')}`,
                    `Mô tả ảnh: ${crawlData.imageDescriptions.join(', ')}`,
                    `Nội dung text: ${crawlData.textContent}`,
                    `=== HẾT NỘI DUNG WEBSITE ===`
                ].join('\n');
                console.log('✅ Crawl website thành công:', crawlData.title);
            } else {
                crawledContent = `[Không crawl được website: ${crawlData.error}]`;
                console.warn('⚠️ Crawl thất bại:', crawlData.error);
            }
        } catch (err) {
            crawledContent = '[Server crawl không chạy. Hãy chạy: npm start]';
            console.warn('⚠️ Không kết nối được server:', err.message);
        }
    }

    // ==========================================
    // 🚀 PHASE 1: GỌI AGENT 1 (RESEARCH)
    // ==========================================
    setLoadingStatus('🔍 Agent 1 (Research): Đang phân tích dữ liệu crawl...');

    const researchInput = [
        `URL Website: ${prospectData.website || 'Không có'}`,
        crawledContent ? `\n${crawledContent}\n` : '',
        `Facebook/LinkedIn công ty: ${prospectData.companySocial || 'Không có'}`,
        `LinkedIn Manager: ${prospectData.managerSocial || 'Không có'}`,
        `Ghi chú từ Sales: ${prospectData.notes || 'Không có ghi chú cụ thể.'}`
    ].join('\n');

    const modelAgent1 = document.getElementById('api-model-agent1').value;
    const modelAgent2 = document.getElementById('api-model-agent2').value;

    try {
        researchData = await callAgent(RESEARCH_AGENT_PROMPT, researchInput, modelAgent1);
        console.log('✅ Agent 1 hoàn thành:', researchData);

        // Cập nhật tên công ty từ Agent 1 nếu có
        if (researchData.companyName) {
            prospectData.company = researchData.companyName;
        }
        if (researchData.components && researchData.components.length > 0) {
            prospectData.linhKien = researchData.components.join(', ');
        }

    } catch (err) {
        console.error('❌ Agent 1 lỗi:', err);
        alert(`Agent 1 (Research) gặp lỗi: ${err.message}\nApp sẽ dùng data giả lập.`);
        customEmailTemplates = [
            { tag: "Mock", subject: "Email Mẫu", body: "Đây là email mẫu do Agent 1 lỗi." }
        ];
        hideLoading();
        renderInsight();
        return;
    }

    // ==========================================
    // 🚀 PHASE 2: GỌI AGENT 2 (ANALYST + WRITER)
    // ==========================================
    setLoadingStatus('📊 Agent 2 (Analyst): Đang phân tích chiến lược & viết 3 Cold Email...');

    const analystInput = `BÁO CÁO NGHIÊN CỨU TỪ AGENT 1:\n${JSON.stringify(researchData, null, 2)}\n\nTên người nhận mặc định: Anh/Chị Quản lý Sản xuất`;

    try {
        const analystResult = await callAgent(ANALYST_AGENT_PROMPT, analystInput, modelAgent2);
        console.log('✅ Agent 2 hoàn thành:', analystResult);

        if (analystResult && analystResult.insight) {
            prospectData.industry = analystResult.insight.companySummary || prospectData.industry;
            prospectData.painPoint = analystResult.insight.painPoint || prospectData.painPoint;
            prospectData.buyingWindow = analystResult.insight.buyingWindow || prospectData.buyingWindow;
            prospectData.matchReason = analystResult.insight.matchReason || prospectData.matchReason;
        }
        if (analystResult && analystResult.emails) {
            customEmailTemplates = analystResult.emails;
        }

    } catch (err) {
        console.error('❌ Agent 2 lỗi:', err);
        alert(`Agent 2 (Analyst) gặp lỗi: ${err.message}\nApp sẽ dùng data giả lập.`);
        customEmailTemplates = [
            { tag: "Mock", subject: "Email Mẫu (Agent 2 lỗi)", body: "Agent 1 đã thu thập thành công nhưng Agent 2 không thể phân tích. Vui lòng thử lại." }
        ];
    }

    hideLoading();
    renderInsight();
}

// =============================================
// RENDER INSIGHT LÊN GIAO DIỆN
// =============================================
function renderInsight() {
    document.getElementById('insight-company-summary').innerHTML = `<strong>Company:</strong> ${prospectData.industry}`;
    document.getElementById('insight-painpoints').innerHTML = `<strong>Pain Point sâu sắc:</strong> ${prospectData.painPoint}`;
    document.getElementById('insight-buyingwindow').innerHTML = `<strong>Buying Window & Trend:</strong> ${prospectData.buyingWindow}`;
    document.getElementById('insight-matchreason').innerHTML = prospectData.matchReason;

    // Render PESTLE data if available from Agent 1
    const pBarriersEl = document.getElementById('insight-pestle-barriers');
    const pBenefitsEl = document.getElementById('insight-pestle-benefits');
    
    if (researchData && researchData.pestleImpact) {
        pBarriersEl.innerHTML = `<strong>Barriers (PESTLE):</strong> ${researchData.pestleImpact.barriers || 'Chưa xác định'}`;
        pBenefitsEl.innerHTML = `<strong>Benefits (PESTLE):</strong> ${researchData.pestleImpact.benefits || 'Chưa xác định'}`;
    } else {
        pBarriersEl.innerHTML = `<strong>Barriers (PESTLE):</strong> API không trả về data`;
        pBenefitsEl.innerHTML = `<strong>Benefits (PESTLE):</strong> API không trả về data`;
    }

    // Hiển thị Raw Research Data nếu có
    const rawEl = document.getElementById('research-raw-data');
    if (rawEl && researchData) {
        rawEl.innerHTML = `<pre style="white-space: pre-wrap; font-size: 0.8rem; color: #8899aa;">${JSON.stringify(researchData, null, 2)}</pre>`;
    }
}

// =============================================
// BƯỚC 3: SINH EMAIL
// =============================================
function generateEmails() {
    const container = document.getElementById('email-list');
    container.innerHTML = '';

    customEmailTemplates.forEach((template, index) => {
        let subject = (template.subject || '')
            .replace('[Linh kiện]', prospectData.linhKien)
            .replace('[Công ty]', prospectData.company)
            .replace('[Tên Công Ty]', prospectData.company);

        let body = (template.body || '')
            .replace(/\[Recipient\]/g, 'Anh/Chị')
            .replace(/\[Công ty\]/g, prospectData.company)
            .replace(/\[Tên Công Ty\]/g, prospectData.company)
            .replace(/\[Linh kiện\]/g, prospectData.linhKien)
            .replace(/\[Tên của bạn\]/g, 'Khôi');

        const card = document.createElement('div');
        card.className = 'email-card';
        card.innerHTML = `
            <div class="tag">${template.tag || 'Email'}</div>
            <div class="email-subject">Subject: ${subject}</div>
            <div class="email-body">${body}</div>
            <div class="email-actions">
                <button class="btn-primary" onclick="selectEmail(${index})">Chọn & Chỉnh sửa mẫu này</button>
            </div>
        `;
        container.appendChild(card);
    });
}

function selectEmail(index) {
    const template = customEmailTemplates[index];
    let body = (template.body || '')
        .replace(/\[Recipient\]/g, document.getElementById('recipient-name').value)
        .replace(/\[Công ty\]/g, prospectData.company)
        .replace(/\[Tên Công Ty\]/g, prospectData.company)
        .replace(/\[Linh kiện\]/g, prospectData.linhKien)
        .replace(/\[Tên của bạn\]/g, 'Khôi');

    document.getElementById('editable-email').innerText = body;
    goToStep(4);
}

function confirmSend() {
    alert('🚀 Email đã được ghi nhận thành công! Hãy theo dõi phản hồi.');
    goToStep(6);
}

// Mở mail.mtas.vn với nội dung email đã soạn
function openMailClient() {
    const emailBody = document.getElementById('editable-email').innerText;
    const recipientName = document.getElementById('recipient-name').value;

    // Tạo mailto link với nội dung pre-filled
    const subject = encodeURIComponent(`[Antigravity] Giải pháp cấp liệu cho ${prospectData.company}`);
    const body = encodeURIComponent(emailBody);

    // Mở mail.mtas.vn trong tab mới (Webmail)
    const mailUrl = `https://mail.mtas.vn`;
    window.open(mailUrl, '_blank');

    // Đồng thời copy nội dung email vào clipboard để dán nhanh
    navigator.clipboard.writeText(emailBody).then(() => {
        alert(`✅ Nội dung email đã được COPY vào clipboard!\n\nWebmail mail.mtas.vn đã mở trong tab mới.\nHãy soạn email mới và bấm Ctrl+V để dán nội dung.\n\nNgười nhận: ${recipientName}`);
    }).catch(() => {
        alert(`Webmail đã mở. Hãy copy nội dung email thủ công từ Bước 4.`);
    });
}

// =============================================
// BƯỚC 6: BÁO CÁO CUỐI CÙNG
// =============================================
function generateFinalReport() {
    const container = document.getElementById('final-report');
    const content = document.getElementById('editable-email').innerText;

    container.innerHTML = `
        <div style="display: flex; gap: 2rem; margin-top: 1rem; align-items: stretch; flex-wrap: wrap;">
            
            <!-- Cột Insight -->
            <div style="flex: 1; min-width: 300px; background: rgba(255,255,255,0.02); padding: 1.5rem; border-radius: 12px; border: 1px solid var(--border);">
                <h3 style="margin-bottom: 1rem; font-size: 1.1rem; color: var(--primary);">📊 Phân tích Insight (Agent 2)</h3>
                <div class="insight-item" style="margin-bottom: 0.8rem;"><strong>Khách hàng:</strong> ${prospectData.company}</div>
                <div class="insight-item" style="margin-bottom: 0.8rem;"><strong>Ngành:</strong> ${prospectData.industry}</div>
                <div class="insight-item" style="margin-bottom: 0.8rem;"><strong>Linh kiện:</strong> ${prospectData.linhKien}</div>
                <div class="insight-item" style="margin-bottom: 0.8rem;"><strong>Pain Point:</strong> ${prospectData.painPoint}</div>
                <div class="insight-item" style="margin-bottom: 0.8rem;"><strong>Buying Window:</strong> ${prospectData.buyingWindow}</div>
                <div class="insight-item" style="margin-bottom: 0.8rem;"><strong>Lý do phù hợp:</strong> ${prospectData.matchReason}</div>
                <div class="insight-item" style="margin-bottom: 0.8rem; color: #ff5252;"><strong>Barriers:</strong> ${researchData && researchData.pestleImpact ? researchData.pestleImpact.barriers : 'Chưa xác định'}</div>
                <div class="insight-item" style="color: #00fa9a;"><strong>Benefits:</strong> ${researchData && researchData.pestleImpact ? researchData.pestleImpact.benefits : 'Chưa xác định'}</div>
            </div>

            <!-- Cột Email Final -->
            <div style="flex: 2; min-width: 300px; background: rgba(0,242,254,0.03); padding: 1.5rem; border-radius: 12px; border: 1px solid var(--primary);">
                <h3 style="margin-bottom: 1rem; font-size: 1.1rem; color: var(--primary);">📧 Email Final Output</h3>
                <div style="font-size: 0.95rem; line-height: 1.6; white-space: pre-wrap;">${content}</div>
                <div style="margin-top: 1.5rem; border-top: 1px dashed rgba(255,255,255,0.1); padding-top: 1rem; font-size: 0.85rem; color: #888;">
                    <strong>Theo dõi:</strong> Sequence 1 Email chính. Follow-up 1 sau 4 ngày.
                </div>
            </div>

        </div>
    `;
}

// =============================================
// LƯU TRỮ & TẢI CẤU HÌNH API (localStorage)
// =============================================
function saveApiConfig() {
    const config = {
        apiUrl: document.getElementById('api-url').value,
        apiKey: document.getElementById('api-key').value,
        modelAgent1: document.getElementById('api-model-agent1').value,
        modelAgent2: document.getElementById('api-model-agent2').value
    };
    localStorage.setItem('antigravity_api_config', JSON.stringify(config));
    console.log('✅ Đã lưu cấu hình API.');
}

function loadApiConfig() {
    const saved = localStorage.getItem('antigravity_api_config');
    if (saved) {
        try {
            const config = JSON.parse(saved);
            if (config.apiUrl) document.getElementById('api-url').value = config.apiUrl;
            if (config.apiKey) document.getElementById('api-key').value = config.apiKey;
            if (config.modelAgent1) document.getElementById('api-model-agent1').value = config.modelAgent1;
            if (config.modelAgent2) document.getElementById('api-model-agent2').value = config.modelAgent2;
            console.log('✅ Đã tải cấu hình API.');
        } catch (e) { console.warn('Không thể tải cấu hình.'); }
    }
}

// Tự động lưu khi thay đổi input
document.addEventListener('DOMContentLoaded', () => {
    loadApiConfig();
    ['api-url', 'api-key', 'api-model-agent1', 'api-model-agent2'].forEach(id => {
        document.getElementById(id).addEventListener('change', saveApiConfig);
    });
});

console.log('⚡ Antigravity Sales App - Dual Agent Architecture v2 Loaded');