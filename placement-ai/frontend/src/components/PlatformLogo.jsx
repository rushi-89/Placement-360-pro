import { useState } from "react";
import { Globe } from "lucide-react";
import { getHost } from "../utils/getHost";
import { FaLinkedin } from "react-icons/fa";
import {
    SiGithub, SiGitlab, SiLeetcode, SiCodechef, SiCodeforces, SiHackerrank, SiHackerearth,
    SiGeeksforgeeks, SiKaggle, SiMedium, SiDevdotto, SiStackoverflow, SiBehance, SiDribbble,
    SiFigma, SiX, SiInstagram, SiYoutube, SiHashnode
} from "react-icons/si";

// [domain, name keyword, logo, brand colour]
const BRANDS = [
    ["linkedin.com", "linkedin", FaLinkedin, "#0a66c2"],
    ["github.com", "github", SiGithub, "#181717"],
    ["gitlab.com", "gitlab", SiGitlab, "#fc6d26"],
    ["leetcode.com", "leetcode", SiLeetcode, "#ffa116"],
    ["codechef.com", "codechef", SiCodechef, "#5b4638"],
    ["codeforces.com", "codeforces", SiCodeforces, "#1f8acb"],
    ["hackerrank.com", "hackerrank", SiHackerrank, "#00a95c"],
    ["hackerearth.com", "hackerearth", SiHackerearth, "#2c3454"],
    ["geeksforgeeks.org", "geeksforgeeks", SiGeeksforgeeks, "#2f8d46"],
    ["kaggle.com", "kaggle", SiKaggle, "#20beff"],
    ["medium.com", "medium", SiMedium, "#12100e"],
    ["dev.to", "dev.to", SiDevdotto, "#0a0a0a"],
    ["stackoverflow.com", "stack overflow", SiStackoverflow, "#f58025"],
    ["behance.net", "behance", SiBehance, "#1769ff"],
    ["dribbble.com", "dribbble", SiDribbble, "#ea4c89"],
    ["figma.com", "figma", SiFigma, "#f24e1e"],
    ["x.com", "twitter", SiX, "#000000"],
    ["twitter.com", "twitter", SiX, "#000000"],
    ["instagram.com", "instagram", SiInstagram, "#e4405f"],
    ["youtube.com", "youtube", SiYoutube, "#ff0000"],
    ["hashnode.com", "hashnode", SiHashnode, "#2962ff"]
];

// Known platforms use a bundled logo (matched by link first, then name).
// Any other site shows its own favicon.
export default function PlatformLogo({ name = "", url = "", size = 22 }) {
    const [failedHost, setFailedHost] = useState("");
    const host = getHost(url);
    const brand = BRANDS.find(([domain]) => host === domain || host.endsWith(`.${domain}`))
        || BRANDS.find(([, keyword]) => name.toLowerCase().includes(keyword));

    if (brand) {
        const Logo = brand[2];
        return <Logo size={size} color={brand[3]} aria-hidden="true" />;
    }
    if (host && failedHost !== host) {
        return <img src={`https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=64`} width={size} height={size} alt="" onError={() => setFailedHost(host)} />;
    }
    return <Globe size={size} aria-hidden="true" />;
}
