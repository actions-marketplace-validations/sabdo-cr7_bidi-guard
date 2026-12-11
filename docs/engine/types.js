export const DEFAULT_CONFIG = {
    include: [".tsx", ".jsx", ".ts", ".js", ".vue", ".svelte", ".html", ".css", ".scss"],
    ignore: [
        "node_modules",
        ".git",
        ".next",
        "dist",
        "build",
        "out",
        "coverage",
        ".turbo",
        ".nuxt",
        ".svelte-kit",
        "vendor",
    ],
    rules: {
        "tailwind-physical-class": "error",
        "css-physical-property": "error",
        "jsx-inline-physical-style": "error",
        "bidi-directional-icon": "warning",
        "bidi-over-mirrored-icon": "warning",
        "bidi-isolated-input": "warning",
        "bidi-arabic-letter-spacing": "warning",
        "bidi-trojan-source": "error",
    },
};
//# sourceMappingURL=types.js.map