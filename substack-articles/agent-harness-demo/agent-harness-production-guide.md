# The Agent Is the Easy Part: Nine Components a Production-Grade Harness Needs

The first agent demo is usually a model call and a prompt. The model replies, and the project feels like it has an agent.

Then it needs to use a tool. Then it needs to remember a user, stop before sending an email, recover after a timeout, or prove that a change did not break yesterday’s behavior. At that point, the model is only one part of the system. The harness around it is what makes the agent useful and safe to operate.

This walkthrough uses nine small Python examples to build that picture: from a basic chatbot to evaluations. The snippets are intentionally compact. They show the shape of each component; production systems need additional engineering around reliability, access control, observability, and deployment.

You can find the full code implementation for this article in the [agent-harness-demo repository](https://github.com/semihorhanbio/labs/tree/main/substack-articles/agent-harness-demo).

## 1. Start with a model interface

A chatbot can begin with a list of messages and one model call per turn:

```python
model = get_model()
history = [{"role": "system", "content": "You are a helpful assistant."}]

for question in questions:
    history.append({"role": "user", "content": question})
    answer = model.invoke(history).content
    history.append({"role": "assistant", "content": answer})
```

This is a useful baseline. There is a conversation history, a system instruction, and a model adapter. Keeping model selection behind `get_model()` also gives the application one place to configure a provider or a test double.

For production, the model interface should make configuration explicit: model name, provider, timeout, retry policy, and any supported generation settings. Record which configuration produced a response, but take care not to log secrets or sensitive prompt content. Handle provider errors and rate limits as normal application failures rather than assuming every call succeeds.

## 2. Make tool execution explicit

Models can request actions, but application code must decide whether and how to perform them. The hand-built calculator example makes that boundary visible:

```python
model = get_model().bind_tools([calculator])
messages = [HumanMessage("How much is 24 * 3 + 5?")]

reply = model.invoke(messages)             # model requests a tool
call = reply.tool_calls[0]
result = calculator.invoke(call["args"])  # application runs it
messages += [reply, ToolMessage(result, tool_call_id=call["id"])]
final = model.invoke(messages)             # model uses the result
```

The important design choice is that the model proposes a tool call; it does not execute arbitrary code. The harness receives a named call with arguments, runs the corresponding implementation, and returns the result in the conversation.

In a real service, validate arguments against a schema, enforce user and tenant permissions, apply timeouts and resource limits, and return errors in a controlled form. Tools should have narrow responsibilities and least-privilege credentials. Treat model-generated arguments as untrusted input, even when the tool schema is well defined.

## 3. Put the agent loop in one place

Most applications should not hand-roll the repeated “model asks, tool runs, model continues” cycle in every endpoint. An agent runner can own that loop:

```python
agent = create_agent(
    get_model(),
    tools=[calculator, search_docs],
    system_prompt="Use the tools. Never guess numbers.",
)

out = agent.invoke({"messages": [
    ("user", "How many days of annual leave?")
]})
```

The runner coordinates model and tool messages until the model returns a final response. That gives the application a single orchestration boundary where limits and instrumentation can be applied.

Production loops need explicit bounds: maximum model turns, maximum tool calls, time budget, and token or cost budget. Define what happens when a bound is reached, when a tool fails, or when the model emits a malformed call. A loop that is correct on the happy path can still consume a surprising amount of time or money when a tool keeps failing or the model keeps asking for more work.

## 4. Use middleware for cross-cutting controls

Middleware wraps common behavior around model or tool calls. The example logs tool requests and applies a run limit:

```python
@wrap_tool_call
def log_tools(request, handler):
    print("→ tool:", request.tool_call["name"], request.tool_call["args"])
    result = handler(request)
    print("← result:", result.content)
    return result

agent = create_agent(
    get_model(),
    tools=[calculator],
    middleware=[ModelCallLimitMiddleware(run_limit=5), log_tools],
)
```

The model decides what it wants to do; middleware is a place for the application to enforce rules consistently. Besides limits and logging, this layer can provide tracing, policy checks, input and output filtering, and standardized error handling.

The sample prints arguments and results for clarity. A production logger should use structured events with request and trace identifiers, redact sensitive values, and avoid placing private data in ordinary logs. Middleware should also be tested for what happens when its handler raises, times out, or returns an unexpected result.

## 5. Persist conversation state

An agent does not remember a previous request unless the harness supplies or restores the relevant state. A checkpointer can associate state with a conversation thread:

```python
agent = create_agent(
    get_model(), tools=[], checkpointer=InMemorySaver()
)

def ask(text, thread):
    cfg = {"configurable": {"thread_id": thread}}
    out = agent.invoke({"messages": [("user", text)]}, cfg)
    return len(out["messages"])
```

Calls with the same thread ID continue the same conversation; a different ID starts a separate one. This is conversation state, not automatically durable long-term memory about a person. Keeping that distinction prevents a chat transcript from quietly becoming a user profile.

`InMemorySaver` is appropriate for a short example, but its state disappears with the process. Production needs a persistent backend, a retention and deletion policy, tenant isolation, and access controls. Consider how to handle concurrent turns on one thread, large histories, and sensitive content. Summarize or retrieve older context deliberately instead of sending an unlimited transcript on every call.

## 6. Pause for human approval before risky actions

Some actions should wait for a person. The approval example interrupts before sending email and resumes with an explicit decision:

```python
agent = create_agent(
    get_model(),
    tools=[send_email],
    middleware=[HumanInTheLoopMiddleware(
        interrupt_on={"send_email": True}
    )],
    checkpointer=InMemorySaver(),
)

cfg = {"configurable": {"thread_id": "1"}}
out = agent.invoke({"messages": [("user", "email hr@createhq.example")]}, cfg)
action = out["__interrupt__"][0].value["action_requests"][0]
agent.invoke(Command(resume={"decisions": [{"type": "approve"}]}), cfg)
```

The approval point separates proposing an action from carrying it out. It is useful for sending messages, spending money, changing records, or other actions where a mistaken call has real consequences.

For production, show the reviewer enough context to make a decision: the action, the exact arguments, the requesting user, and relevant conversation context. Persist the paused run so it can resume after a restart, authenticate the reviewer, record the decision and timestamp, and define expiration and rejection behavior. Approval should bind to the exact action being approved so changed arguments cannot slip through after review.

## 7. Delegate to specialist agents when it helps

A main agent can call a narrower specialist as a tool. Here, a docs agent searches company material and returns its final answer:

```python
docs_agent = create_agent(
    get_model(),
    tools=[search_docs],
    system_prompt="Answer from the docs. Cite them.",
)

@tool
def ask_docs_agent(question: str) -> str:
    """Ask the docs specialist about company policy."""
    out = docs_agent.invoke({"messages": [("user", question)]})
    return out["messages"][-1].content

boss = create_agent(get_model(), tools=[ask_docs_agent])
```

This gives the specialist a focused prompt and tool set, while the main agent sees a simpler interface. It can reduce prompt clutter and make responsibilities easier to reason about.

Delegation also adds another model call, latency, and cost. Set budgets across the whole call tree, avoid recursive delegation, pass only the context the specialist needs, and define which agent is responsible for citations and final claims. Apply the same permissions and logging rules to specialists as to the main agent; a tool wrapper is not a security boundary by itself.

## 8. Connect external tools through MCP

The Model Context Protocol (MCP) lets a harness discover tools exposed by another program. The example connects to a local directory server and finds a colleague lookup tool:

```python
client = MultiServerMCPClient({
    "directory": {
        "transport": "stdio",
        "command": sys.executable,
        "args": ["servers/directory_server.py"],
    },
})

tools = await client.get_tools()
find = next(t for t in tools if t.name == "find_colleague")
result = await find.ainvoke({"name": "Lee"})
```

Discovery means the integration can be managed separately from the agent code. It also means the harness is trusting another process or service to define tools and return data.

In production, make server identity and configuration explicit, authenticate remote servers, constrain which discovered tools are exposed to which agents, and validate their inputs and outputs. Set timeouts, monitor availability, and treat returned text as untrusted content. Keep credentials outside prompts and logs. Pin or review tool-server changes so a newly added capability does not silently gain access to sensitive workflows.

## 9. Evaluate behavior continuously

An agent can look convincing in a demo and still fail on common questions. A small golden set gives the project a repeatable starting point:

```python
GOLDEN = [
    ("How many days of annual leave?", "24 days"),
    ("How much is 24 * 3 + 5?", "77"),
]

for question, expected in GOLDEN:
    runs = [agent.invoke({"messages": [("user", question)]})
            for _ in range(3)]
    passed = all(expected in r["messages"][-1].content for r in runs)
    print("PASS" if passed else "FAIL", question)
```

Repeating a case matters because model behavior can vary. A few exact answer checks are still only a smoke test, though. They may miss a wrong tool call, a fabricated citation, a permission bypass, or a response that is technically correct but unusable.

Grow the evaluation set from real failure cases and cover both final answers and actions: selected tool, arguments, citations, approval behavior, and error handling. Track results across prompt, model, and tool changes. Keep evaluation data safe to use, and run deterministic unit tests for ordinary tool logic alongside model-based evaluations.

## The harness is the product

These nine examples form a useful map: model access, tools, orchestration, middleware, state, approvals, delegation, integrations, and evaluation. None has to be complicated at first, but each needs a deliberate home as the system grows.

Before calling an agent production-ready, ask whether it has bounded work, least-privilege tool access, durable and isolated state, a review path for consequential actions, useful traces, and tests for the behaviors users depend on. The model supplies language and choices. The harness supplies the rules, memory, and evidence that let the rest of the application trust those choices.
