const express = require('express');
const cors = require('cors');
const cheerio = require('cheerio');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

// Phục vụ các file tĩnh (index.html, app.js, style.css)
app.use(express.static(path.join(__dirname)));

// =============================================
// API: CRAWL WEBSITE → Trả về text thuần
// =============================================
app.post('/api/crawl', async (req, res) => {
    const { url } = req.body;

    if (!url) {
        return res.status(400).json({ error: 'Thiếu URL' });
    }

    console.log(`🔍 Đang crawl: ${url}`);

    try {
        // Dùng fetch (Node 18+) để lấy HTML
        const response = await fetch(url, {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
                'Accept': 'text/html,application/xhtml+xml',
                'Accept-Language': 'vi-VN,vi;q=0.9,en;q=0.8'
            },
            signal: AbortSignal.timeout(15000) // timeout 15 giây
        });

        if (!response.ok) {
            throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }

        const html = await response.text();

        // Dùng Cheerio bóc tách text từ HTML
        const $ = cheerio.load(html);

        // Xóa các thẻ không cần thiết
        $('script, style, noscript, iframe, nav, footer, header').remove();

        // Lấy title
        const title = $('title').text().trim();

        // Lấy meta description
        const metaDesc = $('meta[name="description"]').attr('content') || '';

        // Lấy toàn bộ text từ body
        let bodyText = $('body').text()
            .replace(/\s+/g, ' ')        // Gộp khoảng trắng
            .replace(/\n\s*\n/g, '\n')   // Xóa dòng trống thừa
            .trim();

        // Giới hạn 3000 ký tự để không quá tải AI
        if (bodyText.length > 3000) {
            bodyText = bodyText.substring(0, 3000) + '... [CẮT BỚT]';
        }

        // Lấy tất cả link hình ảnh sản phẩm
        const images = [];
        $('img').each((i, el) => {
            const alt = $(el).attr('alt') || '';
            if (alt && images.length < 10) {
                images.push(alt);
            }
        });

        // Lấy tất cả heading
        const headings = [];
        $('h1, h2, h3').each((i, el) => {
            const text = $(el).text().trim();
            if (text && headings.length < 15) {
                headings.push(text);
            }
        });

        const result = {
            success: true,
            url: url,
            title: title,
            metaDescription: metaDesc,
            headings: headings,
            imageDescriptions: images,
            textContent: bodyText,
            charCount: bodyText.length
        };

        console.log(`✅ Crawl xong: ${title} (${bodyText.length} ký tự)`);
        res.json(result);

    } catch (error) {
        console.error(`❌ Lỗi crawl ${url}:`, error.message);
        res.status(500).json({
            success: false,
            error: error.message,
            url: url
        });
    }
});

// =============================================
// KHỞI ĐỘNG SERVER
// =============================================
app.listen(PORT, () => {
    console.log('');
    console.log('⚡ ===================================');
    console.log('⚡ Antigravity Sales App - Server');
    console.log(`⚡ Mở trình duyệt: http://localhost:${PORT}`);
    console.log('⚡ ===================================');
    console.log('');
});
