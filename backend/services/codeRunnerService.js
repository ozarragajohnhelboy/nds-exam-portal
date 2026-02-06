const { exec } = require('child_process');
const util = require('util');
const path = require('path');
const fs = require('fs');
const execPromise = util.promisify(exec);

const HARNESSES = {
    javascript: (userCode, testCommand) => `
${userCode}
(async () => {
    try {
        const result = await ${testCommand}; 
        process.stdout.write(typeof result === 'object' ? JSON.stringify(result) : String(result));
    } catch (err) {
        process.stderr.write(err.message);
        process.exit(1);
    }
})();`,

    python: (userCode, testCommand) => `
import json
import sys
import asyncio

${userCode}

def run_test():
    try:
        result = ${testCommand}
        if isinstance(result, (dict, list)):
            sys.stdout.write(json.dumps(result))
        else:
            sys.stdout.write(str(result))
    except Exception as e:
        sys.stderr.write(str(e))
        sys.exit(1)

if __name__ == "__main__":
    run_test()`,

    java: (userCode, testCommand) => `
import java.util.*;

public class Solution {
    ${userCode}
    public static void main(String[] args) {
        try {
            Solution sol = new Solution();
            // Simple logic to handle 'sol.' prefix if missing
            Object result = ${testCommand.includes('(') && !testCommand.startsWith('sol.') ? 'sol.' + testCommand : testCommand};
            System.out.print(result);
        } catch (Exception e) {
            System.err.print(e.getMessage());
            System.exit(1);
        }
    }
}`
};

/**
 * Executes code directly on the Cloud Run instance.
 * Security is provided by gVisor (Cloud Run's container runtime).
 */
async function runCodeInSandbox(language, userCode, testCase, jobId) {
    const tempDir = path.join('/tmp', 'jobs', String(jobId).replace(/[^a-zA-Z0-9]/g, ''));
    
    if (!fs.existsSync(tempDir)) {
        fs.mkdirSync(tempDir, { recursive: true });
    }

    const lang = language.toLowerCase();
    const extMap = { python: 'py', java: 'java', javascript: 'js' };
    const ext = extMap[lang] || 'txt';
    const fileName = `Solution.${ext}`;
    const filePath = path.join(tempDir, fileName);

    try {
        if (!HARNESSES[lang]) throw new Error(`Language ${lang} not supported`);
        
        const script = HARNESSES[lang](userCode, testCase);
        fs.writeFileSync(filePath, script, { encoding: 'utf8' });
    } catch (err) {
        return { success: false, error: `Initialization Error: ${err.message}` };
    }

    // Execution commands with resource limits where possible
    const commands = {
        python: `python3 ${fileName}`,
        javascript: `node --max-old-space-size=128 ${fileName}`, // Limit Node memory
        java: `javac ${fileName} && java -Xmx128m Solution`      // Limit JVM memory
    };

    try {
        const { stdout, stderr } = await execPromise(commands[lang], {
            cwd: tempDir,
            timeout: 5000, 
            killSignal: 'SIGKILL',
            // Strip environment variables for security
            env: { PATH: process.env.PATH, NODE_ENV: 'production' } 
        });

        return { success: true, output: stdout.trim() };
    } catch (err) {
        // err.code is the exit code, err.killed is true if timeout reached
        const errorOutput = err.stderr || err.stdout || err.message;
        return {
            success: false,
            error: err.killed ? "Execution Timed Out (5s limit)" : errorOutput.trim(),
            isTimeout: !!err.killed
        };
    } finally {
        // Crucial: /tmp is backed by memory in Cloud Run. 
        // Failing to delete files will lead to Memory Limit Exceeded errors.
        try {
            fs.rmSync(tempDir, { recursive: true, force: true });
        } catch (e) {
            console.error("Cleanup failed:", e.message);
        }
    }
}

module.exports = { runCodeInSandbox };