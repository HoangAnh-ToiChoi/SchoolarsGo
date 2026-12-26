/* global location, localStorage, document -- preloadByPath chạy trong trình duyệt */
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

// File cấu hình là ESM: không có __dirname sẵn (Vite tự chèn khi chạy, nhưng lint và Node thuần thì không)
const ROOT_DIR = path.dirname(fileURLToPath(import.meta.url));

// Chống XSS: chỉ cho phép script từ chính trang. Chỉ gắn khi build (bản dev của Vite cần script nội tuyến).
const CSP = [
    "default-src 'self'",
    "script-src 'self' https://accounts.google.com/gsi/client", // nút Đăng nhập với Google
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://accounts.google.com/gsi/style",
    "font-src 'self' https://fonts.gstatic.com",
    "img-src 'self' data: https:",
    "connect-src 'self' https: wss://*.supabase.co", // wss: Supabase Realtime (chuông, học bổng mới)
    "frame-src https://accounts.google.com/gsi/", // khung nút và cửa sổ chọn tài khoản Google
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
].join("; ");

const cspPlugin = () => ({
    name: "scholarsgo-csp",
    apply: "build",
    transformIndexHtml: (html) =>
        html.replace(
            "<head>",
            `<head>\n    <meta http-equiv="Content-Security-Policy" content="${CSP}" />`,
        ),
});

// Trang cần file nào ngay lúc mở. Không có bước này thì trình duyệt chạy xong JS chính mới biết phải tải trang,
// tải xong trang mới biết phải tải ảnh: ba lượt chờ nối đuôi nhau, người dùng nhìn màn trắng.
const PRELOAD_MODULES = {
    landing: ["/src/pages/landing/index.jsx"],
    home: ["/src/layouts/userLayout/index.jsx", "/src/pages/home/index.jsx"],
    app: ["/src/layouts/userLayout/index.jsx"],
};
const LANDING_IMAGE = "studentSide.webp";

// Chạy trong trình duyệt, trước JS chính: chọn nhóm file theo đường dẫn rồi tải song song với JS chính.
// Cùng luật với resolveRootView: khách mở "/" là landing, còn dấu phiên đăng nhập thì là trang Khám phá.
function preloadByPath(base, files, image) {
    const path = location.pathname.slice(base.length - 1);
    let hasSession = false;
    try {
        hasSession = Boolean(localStorage.getItem("scholarsgo.session"));
    } catch {
        // trình duyệt chặn localStorage: coi như khách
    }
    const isGuestRoot = path === "/" && !hasSession && !location.search;
    let group = "app";
    if (path === "/welcome" || isGuestRoot) group = "landing";
    else if (path === "/" || path === "/scholarships") group = "home";
    else if (/^\/(login|register|forgotPassword|resetPassword|verifyEmail)/.test(path)) return;

    // main.jsx đọc nhóm này để chờ đúng trang đầu rồi mới render (loadEntryPages ở pageLoaders.js)
    document.documentElement.dataset.entry = group;
    const add = (attrs) => document.head.appendChild(Object.assign(document.createElement("link"), attrs));
    files[group].forEach((file) => add({ rel: "modulepreload", href: base + file }));
    if (group === "landing") add({ rel: "preload", as: "image", href: base + image });
}

// Mọi chunk mà một module cần, kể cả chunk con; bỏ những chunk index.html đã tải sẵn
function collectChunks(bundle, modules, skip) {
    const chunks = Object.values(bundle).filter((file) => file.type === "chunk");
    const found = new Set();
    const visit = (name) => {
        if (skip.has(name) || found.has(name)) return;
        found.add(name);
        bundle[name].imports.forEach(visit);
    };
    modules.forEach((module) => {
        const chunk = chunks.find((file) => file.facadeModuleId?.replaceAll("\\", "/").endsWith(module));
        if (!chunk) throw new Error(`preload: không thấy chunk của ${module}`);
        visit(chunk.fileName);
    });
    return [...found];
}

const preloadPlugin = () => {
    let base = "/";
    return {
        name: "scholarsgo-preload",
        apply: "build",
        configResolved: (config) => {
            base = config.base;
        },
        transformIndexHtml: {
            order: "post",
            handler(html, { bundle, chunk: entry }) {
                const loaded = new Set([entry.fileName, ...entry.imports]);
                const files = Object.fromEntries(
                    Object.entries(PRELOAD_MODULES).map(([group, modules]) => [group, collectChunks(bundle, modules, loaded)]),
                );
                const image = Object.values(bundle).find((file) => file.type === "asset" && file.names?.includes(LANDING_IMAGE));
                if (!image) throw new Error(`preload: không thấy ảnh ${LANDING_IMAGE}`);

                const code = `(${preloadByPath})(${[base, files, image.fileName].map((value) => JSON.stringify(value)).join(",")})`;
                // CSP cấm script nội tuyến: chỉ mở đúng đoạn này bằng mã băm nội dung
                const hash = createHash("sha256").update(code).digest("base64");
                return html
                    .replace("script-src 'self'", `script-src 'self' 'sha256-${hash}'`)
                    // Đứng trước file CSS đầu tiên: script nội tuyến nằm sau CSS thì phải chờ CSS đó tải xong mới chạy
                    .replace('<link rel="preconnect"', () => `<script>${code}</script>\n    <link rel="preconnect"`);
            },
        },
    };
};

// GitHub Pages không có rewrite cho SPA: dùng 404.html (bản sao index.html) để link sâu vẫn mở được
const spaFallbackPlugin = (outDir) => ({
    name: "scholarsgo-spa-fallback",
    apply: "build",
    closeBundle() {
        fs.copyFileSync(
            path.join(outDir, "index.html"),
            path.join(outDir, "404.html"),
        );
        fs.writeFileSync(path.join(outDir, ".nojekyll"), "");
    },
});

const VENDOR_CHUNKS = {
    react: [
        "react",
        "react-dom",
        "scheduler",
        "react-router",
        "react-router-dom",
        "@remix-run/router",
    ],
    data: [
        "@reduxjs/toolkit",
        "redux",
        "react-redux",
        "immer",
        "reselect",
        "@tanstack/query-core",
        "@tanstack/react-query",
        "axios",
    ],
    // Nhẹ, trang nào cũng dùng (nút bấm, icon, ngày tháng)
    ui: [
        "@radix-ui/react-slot",
        "@radix-ui/react-compose-refs",
        "@heroicons/react",
        "date-fns",
        "tailwind-merge",
        "clsx",
    ],
    // Menu, hộp thoại, tab: chỉ khung người dùng cần, landing không tải.
    // Phải đứng sau ui: tên gói cụ thể ở trên được chọn trước tên nhóm @radix-ui
    overlay: ["@radix-ui", "@floating-ui"],
};

function vendorChunk(id) {
    const match = id.match(/node_modules\/((?:@[^/]+\/)?[^/]+)/);
    if (!match) return undefined;
    const pkg = match[1];
    const scope = pkg.split("/")[0];
    const entry = Object.entries(VENDOR_CHUNKS).find(
        ([, pkgs]) => pkgs.includes(pkg) || pkgs.includes(scope),
    );
    return entry?.[0];
}

// Cổng mặc định của dự án khi ScholarGo-ui/.env.local chưa khai: Vite 5173, preview 4173, backend 3000 (PORT của ScholarGo-api/.env.local)
const DEFAULT_DEV_PORT = 5173;
const DEFAULT_PREVIEW_PORT = 4173;
const DEFAULT_API_PROXY_TARGET = "http://localhost:3000";

// Cửa sổ chọn tài khoản Google (popup) gửi kết quả về trang bằng postMessage: COOP mặc định chặn,
// nên lần bấm đầu không nhận được token. same-origin-allow-popups cho popup Google trả kết quả về
const GOOGLE_POPUP_HEADERS = {
    "Cross-Origin-Opener-Policy": "same-origin-allow-popups",
};

/** Cấu hình chung cho npm run dev và vite preview: cổng + chuyển /api sang backend. */
function localServer(port, apiProxyTarget) {
    return {
        port,
        headers: GOOGLE_POPUP_HEADERS,
        proxy: {
            "/api": { target: apiProxyTarget, changeOrigin: true },
        },
    };
}

export default defineConfig(({ mode }) => {
    const env = loadEnv(mode, process.cwd(), "");
    // Cổng và địa chỉ backend lấy từ .env.local (không có tiền tố VITE_ nên không lọt vào code gửi xuống trình duyệt)
    const devPort = Number(env.DEV_SERVER_PORT) || DEFAULT_DEV_PORT;
    const previewPort = Number(env.PREVIEW_PORT) || DEFAULT_PREVIEW_PORT;
    const apiProxyTarget = env.API_PROXY_TARGET || DEFAULT_API_PROXY_TARGET;
    const outDir = path.resolve(ROOT_DIR, "dist");
    return {
        // Bản GitHub Pages (mode "pages") chạy dưới /SchoolarsGo/
        base: env.VITE_BASE_PATH || "/",
        plugins: [
            react({
                // React 19 Compiler: tự động memoize component/hook theo chuẩn React 19 để giảm re-render thừa
                babel: { plugins: ["babel-plugin-react-compiler"] },
            }),
            cspPlugin(),
            preloadPlugin(),
            ...(mode === "pages" ? [spaFallbackPlugin(outDir)] : []),
        ],
        resolve: {
            alias: {
                // Import từ gốc src: import { Button } from '~/components/ui/button'
                "~": path.resolve(ROOT_DIR, "./src"),
            },
        },
        build: {
            rollupOptions: {
                output: {
                    // Thư viện ít đổi tách riêng: lần deploy sau trình duyệt vẫn dùng bản cache, chỉ tải lại code app
                    manualChunks: vendorChunk,
                },
            },
        },
        server: localServer(devPort, apiProxyTarget),
        preview: localServer(previewPort, apiProxyTarget),
    };
});
