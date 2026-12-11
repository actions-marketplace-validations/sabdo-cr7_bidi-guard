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
        "bidi-directional-icon": "warning",
        "bidi-isolated-input": "warning",
    },
};
//# sourceMappingURL=types.js.map