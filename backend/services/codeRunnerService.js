const { exec } = require('child_process');
const util = require('util');
const path = require('path');
const fs = require('fs');
const execPromise = util.promisify(exec);

const HARNESSES = {
    javascript: (userCode, testCommand) => `
// 1. Inject candidate code
${userCode}

// 2. Execute command and capture output
try {
    // result of the command (e.g., sum(1, 2))
    const result = ${testCommand}; 
    
    // Convert objects/arrays to JSON, otherwise cast to string
    if (typeof result === 'object') {
        process.stdout.write(JSON.stringify(result));
    } else {
        process.stdout.write(String(result));
    }
} catch (err) {
    process.stderr.write(err.message);
    process.exit(1);
}
`,

    python: (userCode, testCommand) => `
import json
import sys

# 1. Inject candidate code
${userCode}

# 2. Execute command and capture output
try:
    # result of the command (e.g., sum(1, 2))
    result = ${testCommand}
    
    if isinstance(result, (dict, list)):
        sys.stdout.write(json.dumps(result))
    else:
        sys.stdout.write(str(result))
except Exception as e:
    sys.stderr.write(str(e))
    sys.exit(1)
`,

    java: (userCode, testCommand) => `
import java.util.*;
import java.util.stream.*;

public class Solution {
    // 1. Inject candidate code as methods of the Solution class
    ${userCode}

    public static void main(String[] args) {
        try {
            Solution sol = new Solution();
            // 2. Execute command (e.g., sol.sum(1, 2))
            // Note: In Java, the test_command must be prefixed with 'sol.' 
            // OR the user methods must be static.
            Object result = ${testCommand.startsWith('sol.') ? testCommand : 'sol.' + testCommand};
            System.out.print(result);
        } catch (Exception e) {
            System.err.print(e.getMessage());
            System.exit(1);
        }
    }
}
`
};

async function runCodeInDocker(language, userCode, testCase, tempDir) {

    if (!fs.existsSync(tempDir)) {
        fs.mkdirSync(tempDir, { recursive: true });
    }

    const lang = language.toLowerCase();
    const ext = { python: 'py', java: 'java', javascript: 'js' }[lang];
    const fileName = `Solution.${ext}`;
    const filePath = path.join(tempDir, fileName);

    try {
        const script = HARNESSES[lang](userCode, testCase);
        fs.writeFileSync(filePath, script, { encoding: 'utf8', flag: 'w' });

        console.log(`✅ File written: ${fileName} (${fs.statSync(filePath).size} bytes)`);

    } catch (err) {
        console.error("❌ FS WRITE ERROR:", err.message);
        return { success: false, error: "System failed to write code file." };
    }

    const commands = {
        python: `python3 ${fileName} `,
        javascript: `node ${fileName} `,
        java: `javac ${fileName} && java Solution`
    };

    let absolutePath = tempDir.replace(/\\/g, '/');
    if (absolutePath.includes(':')) {
        const drive = absolutePath.charAt(0).toLowerCase();
        absolutePath = `/${drive}${absolutePath.substring(2)}`;
    }

    const dockerCmd = `docker run --rm -v "${absolutePath}:/home/sandbox:ro" --net none --memory 256m --cpus 0.5 runner-image /bin/bash -c "cd /home/sandbox && ${commands[lang]}"`;

    try {
        const { stdout, stderr } = await execPromise(dockerCmd, {
            timeout: 7000,
            killSignal: 'SIGKILL'
        });

        return { success: true, output: stdout.trim() };
    } catch (err) {
        // If the process timed out or crashed, err.stderr will contain the reason
        return {
            success: false,
            error: err.stderr || err.stdout || err.message,
            isTimeout: err.killed
        };
    }
}

module.exports = { runCodeInDocker };