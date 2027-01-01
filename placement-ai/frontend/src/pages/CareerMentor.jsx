import { useCallback, useEffect, useRef, useState } from "react";
import { Bot, Plus, Send, MessageSquare, Sparkles, Trash2, ArrowUpRight, LoaderCircle } from "lucide-react";
import { apiRequest } from "../services/api";
import StudentSidebar from "../components/StudentSidebar";
import "./CareerMentor.css";

const starterPrompts = [
    "Analyse my placement preparation and identify my biggest weaknesses.",
    "Create a 30-day plan to improve my technical interview skills.",
    "Review my resume strengths and suggest the most important improvements.",
    "Which skills should I prioritise for my target placement role?"
];

const friendlyDate = value => {
    if (!value) return "";
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? "" : date.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
};

export default function CareerMentor() {
    const [conversations, setConversations] = useState([]);
    const [activeId, setActiveId] = useState("");
    const [messages, setMessages] = useState([]);
    const [draft, setDraft] = useState("");
    const [loadingHistory, setLoadingHistory] = useState(true);
    const [loadingConversation, setLoadingConversation] = useState(false);
    const [sending, setSending] = useState(false);
    const [error, setError] = useState("");
    const [historyOpen, setHistoryOpen] = useState(true);
    const bottomRef = useRef(null);
    const inputRef = useRef(null);

    const loadConversations = useCallback(async () => {
        try {
            const data = await apiRequest("/mentor/conversations");
            setConversations(data.conversations || []);
        } catch (err) {
            setError(err.message || "Unable to load your saved conversations.");
        } finally {
            setLoadingHistory(false);
        }
    }, []);

    useEffect(() => { loadConversations(); }, [loadConversations]);
    useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [messages, sending]);

    const openConversation = async id => {
        if (!id || id === activeId) return;
        setLoadingConversation(true);
        setError("");
        try {
            const data = await apiRequest(`/mentor/conversations/${id}`);
            setActiveId(id);
            setMessages(data.conversation?.messages || []);
        } catch (err) {
            setError(err.message || "Unable to open this conversation.");
        } finally {
            setLoadingConversation(false);
        }
    };

    const startNewConversation = () => {
        setActiveId("");
        setMessages([]);
        setDraft("");
        setError("");
        inputRef.current?.focus();
    };

    const sendMessage = async text => {
        const message = String(text ?? draft).trim();
        if (!message || sending) return;
        setError("");
        setDraft("");
        setMessages(current => [...current, { role: "user", content: message, _id: `local-${Date.now()}` }]);
        setSending(true);
        try {
            const data = await apiRequest("/mentor/chat", {
                method: "POST",
                body: JSON.stringify({ message, ...(activeId ? { conversationId: activeId } : {}) })
            });
            if (data.conversationId) setActiveId(data.conversationId);
            setMessages(current => [...current, {
                role: "assistant",
                content: data.reply,
                _id: `reply-${Date.now()}`,
                model: data.model
            }]);
            await loadConversations();
        } catch (err) {
            setMessages(current => current.filter(item => !String(item._id || "").startsWith("local-")));
            setDraft(message);
            setError(err.message || "The mentor could not send a response. Please try again.");
        } finally {
            setSending(false);
            inputRef.current?.focus();
        }
    };

    const visibleTitle = item => item.title?.trim() || "Career conversation";

    return (
        <><StudentSidebar /><main className="cm-page">
            <div className="cm-shell">
                <aside className={`cm-history ${historyOpen ? "open" : "closed"}`}>
                    <div className="cm-history-head">
                        <div><span>YOUR WORKSPACE</span><h2>Conversations</h2></div>
                        <button type="button" className="cm-new" onClick={startNewConversation} aria-label="Start a new conversation"><Plus size={17} /></button>
                    </div>
                    <button type="button" className="cm-new-wide" onClick={startNewConversation}><Plus size={16} /> New conversation</button>
                    <div className="cm-history-list">
                        {loadingHistory ? <p className="cm-muted">Loading conversations…</p> :
                            conversations.length ? conversations.map(item => (
                                <button type="button" key={item._id} className={`cm-history-item ${activeId === item._id ? "active" : ""}`} onClick={() => openConversation(item._id)}>
                                    <MessageSquare size={16} />
                                    <span><b>{visibleTitle(item)}</b><small>{item.messageCount || 0} messages · {friendlyDate(item.lastMessageAt)}</small></span>
                                </button>
                            )) : <div className="cm-history-empty"><MessageSquare size={22} /><p>No conversations yet</p><small>Your chats will appear here.</small></div>}
                    </div>
                </aside>

                <section className="cm-chat">
                    <header className="cm-topbar">
                        <button type="button" className="cm-mobile-history" onClick={() => setHistoryOpen(value => !value)} aria-label="Toggle conversation history"><MessageSquare size={18} /></button>
                        <div className="cm-avatar"><Bot size={21} /></div>
                        <div className="cm-heading"><h1>AI Career Mentor</h1><p><span className="cm-online-dot" /> Personalised placement guidance</p></div>
                        <span className="cm-powered"><Sparkles size={14} /> Gemini AI</span>
                    </header>

                    <div className="cm-messages" aria-live="polite">
                        {loadingConversation ? <div className="cm-loading"><LoaderCircle size={22} /> Loading conversation…</div> : messages.length === 0 ? (
                            <div className="cm-welcome">
                                <div className="cm-welcome-icon"><Sparkles size={25} /></div>
                                <span className="cm-eyebrow">YOUR PERSONAL PLACEMENT COACH</span>
                                <h2>Let's build your career,<br />one step at a time.</h2>
                                <p>Ask about your resume, interviews, skills, placement readiness or career goals. I’ll use your Placement-360 profile to make the guidance relevant.</p>
                                <div className="cm-suggestions">
                                    {starterPrompts.map(prompt => <button type="button" key={prompt} onClick={() => sendMessage(prompt)} disabled={sending}><span>{prompt}</span><ArrowUpRight size={16} /></button>)}
                                </div>
                            </div>
                        ) : (
                            <div className="cm-message-list">
                                {messages.map((item, index) => <article key={item._id || index} className={`cm-message ${item.role === "user" ? "user" : "assistant"}`}>
                                    {item.role !== "user" && <div className="cm-message-avatar"><Bot size={17} /></div>}
                                    <div className="cm-message-body">
                                        <span className="cm-message-author">{item.role === "user" ? "You" : "Career Mentor"}</span>
                                        <p>{item.content}</p>
                                    </div>
                                </article>)}
                                {sending && <article className="cm-message assistant"><div className="cm-message-avatar"><Bot size={17} /></div><div className="cm-typing"><i /><i /><i /><span>Thinking through your profile…</span></div></article>}
                                <div ref={bottomRef} />
                            </div>
                        )}
                    </div>

                    {error && <div className="cm-error" role="alert">{error}</div>}
                    <form className="cm-composer" onSubmit={event => { event.preventDefault(); sendMessage(); }}>
                        <textarea ref={inputRef} value={draft} onChange={event => setDraft(event.target.value)} onKeyDown={event => { if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); sendMessage(); } }} placeholder="Ask your career mentor anything…" rows={1} maxLength={4000} disabled={sending} aria-label="Message your career mentor" />
                        <div className="cm-composer-bottom"><span>Enter to send · Shift + Enter for a new line</span><button type="submit" disabled={!draft.trim() || sending} aria-label="Send message">{sending ? <LoaderCircle size={18} className="cm-spin" /> : <Send size={18} />}</button></div>
                    </form>
                    <p className="cm-disclaimer">AI guidance is a helpful starting point. Verify important placement and eligibility details with official information.</p>
                </section>
            </div>
        </main></>
    );
}
