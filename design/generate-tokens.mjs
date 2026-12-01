import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, '..', '..');

const tokensPath = path.join(__dirname, 'tokens.json');
const tokens = JSON.parse(fs.readFileSync(tokensPath, 'utf8'));

function toKebab(key) {
  return key.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();
}

function hexToRgbChannels(hex) {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `${r} ${g} ${b}`;
}

function hexToDartColor(hex) {
  const clean = hex.replace('#', '').toUpperCase();
  return `Color(0xFF${clean})`;
}

function writeFileEnsuringDir(filePath, content) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, content, 'utf8');
}

// 1. Generate admin/src/theme/tokens.css
const lightVars = Object.entries(tokens.color.light)
  .map(([k, v]) => `  --color-${toKebab(k)}: ${hexToRgbChannels(v)};`)
  .join('\n');

const darkVars = Object.entries(tokens.color.dark)
  .map(([k, v]) => `  --color-${toKebab(k)}: ${hexToRgbChannels(v)};`)
  .join('\n');

const spacingVars = Object.entries(tokens.spacing)
  .map(([k, v]) => `  --space-${toKebab(k)}: ${v}px;`)
  .join('\n');

const radiusVars = Object.entries(tokens.radius)
  .map(([k, v]) => `  --radius-${toKebab(k)}: ${v}px;`)
  .join('\n');

const tokensCss = `/* GENERATED FROM platform/design/tokens.json — DO NOT EDIT BY HAND */

@font-face {
  font-family: 'Plus Jakarta Sans';
  font-style: normal;
  font-weight: 600;
  font-display: swap;
  src: url('../assets/fonts/PlusJakartaSans-SemiBold.ttf') format('truetype');
}

@font-face {
  font-family: 'Plus Jakarta Sans';
  font-style: normal;
  font-weight: 700;
  font-display: swap;
  src: url('../assets/fonts/PlusJakartaSans-Bold.ttf') format('truetype');
}

@font-face {
  font-family: 'Inter';
  font-style: normal;
  font-weight: 400;
  font-display: swap;
  src: url('../assets/fonts/Inter-Regular.ttf') format('truetype');
}

@font-face {
  font-family: 'Inter';
  font-style: normal;
  font-weight: 500;
  font-display: swap;
  src: url('../assets/fonts/Inter-Medium.ttf') format('truetype');
}

@font-face {
  font-family: 'Inter';
  font-style: normal;
  font-weight: 600;
  font-display: swap;
  src: url('../assets/fonts/Inter-SemiBold.ttf') format('truetype');
}

:root {
${lightVars}
${spacingVars}
${radiusVars}
  --sidebar-width: ${tokens.layout.sidebarWidth}px;
  --touch-target-min: ${tokens.layout.touchTargetMin}px;
  --motion-state-change: ${tokens.motion.stateChangeMs}ms;
  --motion-surface-enter: ${tokens.motion.surfaceEnterMs}ms;
}

.dark {
${darkVars}
}
`;

writeFileEnsuringDir(path.join(repoRoot, 'admin', 'src', 'theme', 'tokens.css'), tokensCss);

// 2. Generate admin/src/theme/tailwind.tokens.mjs
const tailwindColors = Object.fromEntries(
  Object.keys(tokens.color.light).map((k) => [
    toKebab(k),
    `rgb(var(--color-${toKebab(k)}) / <alpha-value>)`,
  ])
);

const tailwindSpacing = Object.fromEntries(
  Object.entries(tokens.spacing).map(([k, v]) => [`space-${toKebab(k)}`, `${v}px`])
);
tailwindSpacing['sidebar'] = `${tokens.layout.sidebarWidth}px`;
tailwindSpacing['touch'] = `${tokens.layout.touchTargetMin}px`;

const tailwindRadius = {
  sm: `${tokens.radius.sm}px`,
  control: `${tokens.radius.control}px`,
  card: `${tokens.radius.card}px`,
  pill: `${tokens.radius.pill}px`,
};

const tailwindFontSize = Object.fromEntries(
  Object.entries(tokens.typography.scale).map(([k, spec]) => [
    toKebab(k),
    [
      `${spec.size}px`,
      {
        lineHeight: `${spec.lineHeight}px`,
        letterSpacing: `${spec.letterSpacing}px`,
        fontWeight: String(spec.weight),
      },
    ],
  ])
);

const tailwindTokensJs = `// GENERATED FROM platform/design/tokens.json — DO NOT EDIT BY HAND
export const tailwindTokens = ${JSON.stringify(
  {
    colors: tailwindColors,
    spacing: tailwindSpacing,
    borderRadius: tailwindRadius,
    fontFamily: {
      heading: [`"${tokens.typography.fontFamily.heading}"`, 'sans-serif'],
      body: [`"${tokens.typography.fontFamily.body}"`, 'sans-serif'],
    },
    fontSize: tailwindFontSize,
    transitionDuration: {
      'state-change': `${tokens.motion.stateChangeMs}ms`,
      'surface-enter': `${tokens.motion.surfaceEnterMs}ms`,
    },
  },
  null,
  2
)};
`;

writeFileEnsuringDir(
  path.join(repoRoot, 'admin', 'src', 'theme', 'tailwind.tokens.mjs'),
  tailwindTokensJs
);

// 2b. Generate admin/src/theme/designTokens.g.ts (typed values for react-pdf / JS styles)
const tsTokens = `// GENERATED FROM platform/design/tokens.json — DO NOT EDIT BY HAND
export const designTokens = ${JSON.stringify(tokens, null, 2)} as const;
`;

writeFileEnsuringDir(
  path.join(repoRoot, 'admin', 'src', 'theme', 'designTokens.g.ts'),
  tsTokens
);

// 3. Generate daskuul-app/lib/theme/design_tokens.g.dart
const colorFields = Object.keys(tokens.color.light);

const dartClassFields = colorFields
  .map((k) => `  final Color ${k};`)
  .join('\n');

const dartCtorParams = colorFields
  .map((k) => `    required this.${k},`)
  .join('\n');

const dartLightValues = colorFields
  .map((k) => `    ${k}: ${hexToDartColor(tokens.color.light[k])},`)
  .join('\n');

const dartDarkValues = colorFields
  .map((k) => `    ${k}: ${hexToDartColor(tokens.color.dark[k])},`)
  .join('\n');

const dartCopyWithParams = colorFields
  .map((k) => `    Color? ${k},`)
  .join('\n');

const dartCopyWithAssign = colorFields
  .map((k) => `      ${k}: ${k} ?? this.${k},`)
  .join('\n');

const dartLerpAssign = colorFields
  .map((k) => `      ${k}: Color.lerp(${k}, other.${k}, t)!,`)
  .join('\n');

function dartDouble(n) {
  return Number.isInteger(n) ? `${n}.0` : String(n);
}

const dartSpacing = Object.entries(tokens.spacing)
  .map(([k, v]) => `  static const double ${k} = ${dartDouble(v)};`)
  .join('\n');

const dartRadius = Object.entries(tokens.radius)
  .map(([k, v]) => `  static const double ${k} = ${dartDouble(v)};`)
  .join('\n');

const dartScale = Object.entries(tokens.typography.scale)
  .map(([k, spec]) => {
    const family =
      spec.family === 'heading'
        ? 'AppTypographyTokens.headingFamily'
        : 'AppTypographyTokens.bodyFamily';
    const fontWeight = `FontWeight.w${spec.weight}`;
    const tabular = k === 'markLg' ? '\n    fontFeatures: [FontFeature.tabularFigures()],' : '';
    return `  static const TextStyle ${k} = TextStyle(
    fontFamily: ${family},
    fontSize: ${dartDouble(spec.size)},
    height: ${(spec.lineHeight / spec.size).toFixed(4)},
    fontWeight: ${fontWeight},
    letterSpacing: ${dartDouble(spec.letterSpacing)},${tabular}
  );`;
  })
  .join('\n\n');

const dartTokens = `// GENERATED FROM platform/design/tokens.json — DO NOT EDIT BY HAND
import 'package:flutter/material.dart';

class AppBrandTokens {
  const AppBrandTokens._();

  static const String wordmark = '${tokens.brand.wordmark}';
}

class AppSpacing {
  const AppSpacing._();

${dartSpacing}
}

class AppRadius {
  const AppRadius._();

${dartRadius}
}

class AppLayoutTokens {
  const AppLayoutTokens._();

  static const double touchTargetMin = ${tokens.layout.touchTargetMin}.0;
  static const double sidebarWidth = ${tokens.layout.sidebarWidth}.0;
  static const double mobileFrameWidth = ${tokens.layout.mobileFrameWidth}.0;
  static const double mobileFrameHeight = ${tokens.layout.mobileFrameHeight}.0;
  static const Duration stateChangeDuration = Duration(milliseconds: ${tokens.motion.stateChangeMs});
  static const Duration surfaceEnterDuration = Duration(milliseconds: ${tokens.motion.surfaceEnterMs});
}

class AppTypographyTokens {
  const AppTypographyTokens._();

  static const String headingFamily = '${tokens.typography.fontFamily.heading}';
  static const String bodyFamily = '${tokens.typography.fontFamily.body}';

${dartScale}
}

@immutable
class AppColors extends ThemeExtension<AppColors> {
  const AppColors({
${dartCtorParams}
  });

${dartClassFields}

  static const AppColors light = AppColors(
${dartLightValues}
  );

  static const AppColors dark = AppColors(
${dartDarkValues}
  );

  @override
  AppColors copyWith({
${dartCopyWithParams}
  }) {
    return AppColors(
${dartCopyWithAssign}
    );
  }

  @override
  AppColors lerp(covariant ThemeExtension<AppColors>? other, double t) {
    if (other is! AppColors) {
      return this;
    }
    return AppColors(
${dartLerpAssign}
    );
  }
}
`;

writeFileEnsuringDir(
  path.join(repoRoot, 'daskuul-app', 'lib', 'theme', 'design_tokens.g.dart'),
  dartTokens
);

console.log('Generated design tokens for admin and daskuul-app from platform/design/tokens.json');
