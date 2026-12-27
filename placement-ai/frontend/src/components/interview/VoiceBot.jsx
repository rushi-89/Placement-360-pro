// Animated interviewer avatar. The mood drives the CSS animation; the live audio
// level arrives through the --level custom property set on the stage.
export default function VoiceBot({ mood }) {
    return (
        <div className={`vbot vbot-${mood}`} aria-hidden="true">
            <span className="vbot-ripple" /><span className="vbot-ripple" /><span className="vbot-ripple" />
            <span className="vbot-orbit" />
            <div className="vbot-core">
                <div className="vbot-eyes"><i /><i /></div>
                <div className="vbot-mouth"><i /><i /><i /><i /><i /><i /><i /></div>
            </div>
        </div>
    );
}
