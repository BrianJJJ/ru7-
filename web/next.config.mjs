/** @type {import('next').NextConfig} */
const nextConfig = {
  // 純靜態輸出：產物在 web/out，由 Vercel 直接服務；資料一律走 repo 根目錄的 /api/* serverless functions
  output: 'export',
  images: { unoptimized: true },
  reactStrictMode: true,
};
export default nextConfig;
