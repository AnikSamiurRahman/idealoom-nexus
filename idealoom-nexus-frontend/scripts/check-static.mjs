/**
 * Static Export Validator
 * Ensures the Next.js project can be statically exported
 * 
 * Checks for:
 * - No SSR/ISR violations (getServerSideProps, server actions, etc.)
 * - No API routes (app/api, pages/api)
 * - No server-only imports
 * - Dynamic routes have generateStaticParams
 */

import * as fs from "fs";
import * as path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, "..");

const errors = [];
const warnings = [];

// Forbidden patterns
const forbiddenPatterns = [
  { pattern: /getServerSideProps/, message: "getServerSideProps is not allowed in static export" },
  { pattern: /getInitialProps/, message: "getInitialProps is not allowed (use static generation)" },
  { pattern: /revalidate\s*:\s*\d+/, message: "ISR (revalidate) is not allowed in static export" },
  { pattern: /export\s+const\s+dynamic\s*=\s*["']force-dynamic["']/, message: "force-dynamic is not allowed in static export" },
  { pattern: /from\s+["']next\/headers["']/, message: "next/headers is server-only and not allowed" },
  { pattern: /cookies\(\)/, message: "cookies() is server-only and not allowed" },
  { pattern: /headers\(\)/, message: "headers() is server-only and not allowed" },
  { pattern: /from\s+["']server-only["']/, message: "server-only imports are not allowed" },
];

function checkFile(filePath) {
  const content = fs.readFileSync(filePath, "utf-8");
  const relativePath = path.relative(projectRoot, filePath);

  for (const { pattern, message } of forbiddenPatterns) {
    if (pattern.test(content)) {
      errors.push(`${relativePath}: ${message}`);
    }
  }
}

function checkDirectory(dir, excludeDirs = []) {
  if (!fs.existsSync(dir)) {
    return;
  }

  const items = fs.readdirSync(dir);

  for (const item of items) {
    const fullPath = path.join(dir, item);
    const stat = fs.statSync(fullPath);

    if (stat.isDirectory()) {
      if (excludeDirs.includes(item)) {
        continue;
      }
      checkDirectory(fullPath, excludeDirs);
    } else if (stat.isFile()) {
      if (item.match(/\.(ts|tsx|js|jsx)$/)) {
        checkFile(fullPath);
      }
    }
  }
}

function checkAPIRoutes() {
  const appAPIDir = path.join(projectRoot, "app", "api");
  const pagesAPIDir = path.join(projectRoot, "pages", "api");

  if (fs.existsSync(appAPIDir)) {
    errors.push("app/api directory exists. API routes are not allowed in static export.");
  }

  if (fs.existsSync(pagesAPIDir)) {
    errors.push("pages/api directory exists. API routes are not allowed in static export.");
  }
}

function checkDynamicRoutes() {
  const appDir = path.join(projectRoot, "app");
  
  if (!fs.existsSync(appDir)) {
    return;
  }

  function checkDir(dir) {
    const items = fs.readdirSync(dir);

    for (const item of items) {
      const fullPath = path.join(dir, item);
      const stat = fs.statSync(fullPath);

      if (stat.isDirectory()) {
        // Check if directory name contains dynamic segment
        if (item.match(/\[.*\]/)) {
          // Look for generateStaticParams in the same directory or page.tsx/layout.tsx
          const pageFile = path.join(fullPath, "page.tsx");
          const layoutFile = path.join(fullPath, "layout.tsx");
          
          let hasGenerateStaticParams = false;
          
          for (const file of [pageFile, layoutFile]) {
            if (fs.existsSync(file)) {
              const content = fs.readFileSync(file, "utf-8");
              if (/export\s+(async\s+)?function\s+generateStaticParams/.test(content)) {
                hasGenerateStaticParams = true;
                break;
              }
            }
          }

          if (!hasGenerateStaticParams) {
            const relativePath = path.relative(projectRoot, fullPath);
            warnings.push(`${relativePath}: Dynamic route without generateStaticParams. This may cause build issues.`);
          }
        }

        checkDir(fullPath);
      }
    }
  }

  checkDir(appDir);
}

function checkNextConfig() {
  const configPath = path.join(projectRoot, "next.config.ts");
  
  if (!fs.existsSync(configPath)) {
    errors.push("next.config.ts not found");
    return;
  }

  const content = fs.readFileSync(configPath, "utf-8");
  
  if (!content.includes('output: "export"') && !content.includes("output: 'export'")) {
    errors.push('next.config.ts must include output: "export"');
  }

  if (!content.includes('unoptimized: true')) {
    errors.push('next.config.ts must include images.unoptimized: true');
  }

  if (!content.includes('trailingSlash: true')) {
    warnings.push('next.config.ts should include trailingSlash: true for consistent routing');
  }
}

console.log("🔍 Checking static export compliance...\n");

// Run checks
checkNextConfig();
checkAPIRoutes();
checkDirectory(path.join(projectRoot, "app"), ["node_modules", ".next", "out"]);
checkDirectory(path.join(projectRoot, "pages"), ["node_modules", ".next", "out"]);
checkDirectory(path.join(projectRoot, "components"), ["node_modules"]);
checkDirectory(path.join(projectRoot, "lib"), ["node_modules"]);
checkDynamicRoutes();

// Report results
if (errors.length > 0) {
  console.error("❌ Static export validation FAILED:\n");
  errors.forEach((error) => console.error(`  - ${error}`));
  console.error("");
}

if (warnings.length > 0) {
  console.warn("⚠️  Warnings:\n");
  warnings.forEach((warning) => console.warn(`  - ${warning}`));
  console.warn("");
}

if (errors.length === 0 && warnings.length === 0) {
  console.log("✅ All checks passed! Static export is valid.\n");
  process.exit(0);
}

if (errors.length > 0) {
  console.error(`❌ Found ${errors.length} error(s). Fix them before building.\n`);
  process.exit(1);
}

if (warnings.length > 0) {
  console.log(`✅ Checks passed with ${warnings.length} warning(s).\n`);
  process.exit(0);
}

