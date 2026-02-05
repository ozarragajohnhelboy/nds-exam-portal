const { runCodeInDocker } = require('../services/codeRunnerService');
const path = require('path');

const testCases = [
    {
        lang: 'javascript',
        code: 'function greet(name) { return "Hello, " + name; }',
        test: 'greet("Gemini")',
        expected: 'Hello, Gemini'
    },
    {
        lang: 'python',
        code: 'def greet(name): return f"Hello, {name}"',
        test: 'greet("Gemini")',
        expected: 'Hello, Gemini'
    },
    {
        lang: 'java',
        code: 'public String greet(String name) { return "Hello, " + name; }',
        test: 'sol.greet("Gemini")',
        expected: 'Hello, Gemini'
    }
];

async function runHealthCheck() {
    console.log("🚀 Starting CodeRunner Health Check on GCP VM...\n");

    for (const tc of testCases) {
        const tempDir = path.join(__dirname, 'temp', `test-${tc.lang}`);
        console.log(`Testing ${tc.lang.toUpperCase()}...`);
        
        const result = await runCodeInDocker(tc.lang, tc.code, tc.test, tempDir);

        if (result.success && result.output === tc.expected) {
            console.log(`✅ ${tc.lang.toUpperCase()}: PASS (Output: "${result.output}")`);
        } else {
            console.log(`❌ ${tc.lang.toUpperCase()}: FAIL`);
            console.log(`   Error: ${result.error || 'Mismatched Output'}`);
            console.log(`   Actual: "${result.output}"`);
        }
    }
    console.log("\n--- Health Check Complete ---");
}

runHealthCheck();