const fs = require("node:fs");
const assert = require("node:assert/strict");

const tools = [
    "Player Dashboard",
    "Chain Calculator",
    "Travel Profit Calculator"
];

const builds = [
    {
        name: "Full",
        path: "dist/torn-companion.user.js",
        expected: tools
    },
    {
        name: "Lite",
        path: "dist-profiles/lite/torn-companion.user.js",
        expected: ["Travel Profit Calculator"]
    },
    {
        name: "Custom",
        path: "dist-profiles/custom/torn-companion.user.js",
        expected: [
            "Player Dashboard",
            "Chain Calculator"
        ]
    }
];

for (const build of builds) {
    const script = fs.readFileSync(build.path, "utf8");
    for (const tool of tools) {
        assert.equal(
            script.includes(tool),
            build.expected.includes(tool),
            `${build.name}: incorrect tool inclusion: ${tool}`
        );
    }

    console.log(`${build.name}: PASS`);
}