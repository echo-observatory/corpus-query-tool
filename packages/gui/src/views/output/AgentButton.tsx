import { useState } from "react";
import { PiRobot } from "react-icons/pi";

import type { Query } from "@corpus-query-tool/engine-api";

import { writeAgentPrompt } from "../../lib/input/agentPrompt";
import { CodeSnippet } from "../widgets/CodeSnippet";
import { Modal } from "../widgets/Modal";

/**
 * Opens the text that runs the query of the result with an agent.
 */
export function AgentButton({ query }: { query: Query }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        className="btn btn-sm btn-outline-primary d-flex align-items-center gap-1"
        title="Run this query with an agent"
        aria-label="Run with an agent"
        onClick={() => setOpen(true)}
      >
        <PiRobot />
        {/* Narrow pages need the room for the steps. */}
        <span className="d-none d-md-inline">Run with an agent</span>
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title="Run this query with an agent">
        <p>Give this text to an agent, for it to run the same query and get the same result:</p>
        <CodeSnippet text={writeAgentPrompt(query)} />
      </Modal>
    </>
  );
}
