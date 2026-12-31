import { Link, useNavigate } from "react-router-dom";
import { AskIcon } from "../icons/AskIcon";
import { Logo } from "../icons/Logo";
import { TwitterIcon } from "../icons/TwitterIcon";
import { YoutubeIcon } from "../icons/YoutubeIcon";
import type { ContentType } from "../types";
import { SidebarItem } from "./SidebarItem";

export type Filter = ContentType | "all";

interface SidebarProps {
    // Left out on the Ask page, where no list is shown
    filter?: Filter;
    onFilterChange: (filter: Filter) => void;
}

// A bar across the top on phones, a fixed column on the left from "md" up.
export function Sidebar({ filter, onFilterChange }: SidebarProps) {
    const navigate = useNavigate();

    function logout() {
        localStorage.removeItem("token");
        navigate("/signin");
    }

    return <div className="bg-white p-4 border-b
                           md:fixed md:left-0 md:top-0 md:h-screen md:w-72 md:border-b-0 md:border-r md:pl-6
                           md:flex md:flex-col">
                <div className="flex text-2xl md:pl-4 items-center gap-4">
                    <Logo/>
                    Second Brain
                </div>
                <div className="flex flex-wrap items-center gap-1 pt-4 md:flex-col md:items-start md:pt-8 md:pl-4 md:flex-1">
                    <SidebarItem text="All" icon={<Logo/>} active={filter === "all"} onClick={() => onFilterChange("all")}/>
                    <SidebarItem text="Twitter" icon={<TwitterIcon/>} active={filter === "twitter"} onClick={() => onFilterChange("twitter")}/>
                    <SidebarItem text="Youtube" icon={<YoutubeIcon/>} active={filter === "youtube"} onClick={() => onFilterChange("youtube")}/>
                    <Link to="/ask" aria-current={filter ? undefined : "page"}
                        className={`flex items-center gap-2 py-1 px-2 md:py-2 md:pl-4 md:w-48 rounded text-gray-700 transition-all
                        ${filter ? "hover:bg-gray-100" : "bg-purple-300"}`}>
                        <span className="md:p-2"><AskIcon className="size-6"/></span>
                        Ask my brain
                    </Link>
                    <button type="button" onClick={logout}
                        className="ml-auto md:ml-0 md:mt-auto px-2 py-1 md:pl-4 cursor-pointer text-gray-700 hover:text-red-600">
                        Log out
                    </button>
                </div>
    </div>
}
