import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiRequest } from "../services/api";
import StudentSidebar from "../components/StudentSidebar";
import { StudentNotificationsSkeleton } from "../components/SkeletonLoader";
import "./DriveAnnouncements.css";
import EmptyState from "../components/ui/EmptyState";

export default function StudentNotifications() {
    const [items, setItems] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const load = useCallback(async () => {
        setLoading(true);
        setError("");
        try {
            const data = await apiRequest("/placement/student/notifications");
            setItems(data.notifications || []);
        } catch (err) {
            setError(err.message || "Unable to load notifications.");
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => { load(); }, [load]);

    const markRead = async id => {
        const setReadAt = readAt => setItems(current => current.map(item => item._id === id ? { ...item, readAt } : item));
        setError("");
        setReadAt(new Date().toISOString());
        try {
            await apiRequest("/placement/student/notifications/" + id + "/read", { method: "PATCH", body: JSON.stringify({}) });
        } catch (err) {
            setReadAt(null);
            setError(err.message || "Unable to update notification.");
        }
    };

    return <div className="drive-announcements-layout">
        <StudentSidebar />
        <main className="drive-announcements-main">
            <header><span>STUDENT WORKSPACE</span><h1>Notifications</h1><p>New placement drive announcements from the Placement Office, across all branches.</p></header>
            {error && <div className="da-alert error" role="alert">{error}</div>}
            {loading ? <StudentNotificationsSkeleton /> :
                items.length === 0 ? (!error && <EmptyState icon="✉" title="You’re all caught up" description="New placement drive announcements will appear here, regardless of your branch." />) :
                <section className="da-list">{items.map(item => <article className={"da-card " + (!item.readAt ? "unread" : "")} key={item._id}>
                    <div className="da-card-heading"><div><span className="da-label">{item.readAt ? "Read" : "New announcement"}</span>
                        <h2>{item.driveId?.companyName || item.title}</h2></div><time>{new Date(item.createdAt).toLocaleDateString("en-IN")}</time></div>
                    <p>{item.message}</p>
                    <div className="da-meta"><span>Announcement from {item.sentBy?.name || "Placement Office"}</span>
                        {item.driveId?.applicationDeadline && <span>Deadline: {new Date(item.driveId.applicationDeadline).toLocaleDateString("en-IN")}</span>}</div>
                    <div className="da-actions">
                        {item.readAt ? <span className="da-read-status">✓ Read</span> : <button className="secondary" onClick={() => markRead(item._id)}>Mark as read</button>}
                        <Link to="/student-placement-drives">View placement drives →</Link>
                    </div>
                </article>)}</section>}
            <footer><Link to="/dashboard">Back to dashboard</Link></footer>
        </main>
    </div>;
}
