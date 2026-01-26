import { ProcessLog } from "@/components/ProcessTable";

export interface TestHistoryEntry {
    id: string;
    testId: string;
    testName: string;
    status: TestStatus;
    timestamp: string;
    message: string;
    details?: string;
    structuredLog?: ProcessLog;
}

export type TestStatus = "idle" | "running" | "success" | "error" | "warning";

export interface TestResult {
    status: TestStatus;
    message: string;
    details?: string;
    latency?: number;
    playableFile?: string;
    structuredLog?: ProcessLog;
}

export type LogFunction = (msg: string) => void;

export interface TestCase {
    id: string;
    name: string;
    run: (log: LogFunction) => Promise<TestResult>;
}

export interface TestGroup {
    id: string;
    title: string;
    description: string;
    tests: TestCase[];
}
