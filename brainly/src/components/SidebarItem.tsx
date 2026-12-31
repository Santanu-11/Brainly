import { ReactElement } from "react";

interface SidebarItemProps {
    text: string;
    icon: ReactElement;
    active?: boolean;
    onClick: () => void;
}

export function SidebarItem({text, icon, active, onClick}: SidebarItemProps){
    return <button type="button" onClick={onClick} aria-pressed={active}
                className={`flex items-center gap-2 py-1 px-2 md:py-2 md:pl-4 md:w-48 rounded
                cursor-pointer text-gray-700 transition-all
                ${active ? "bg-purple-300" : "hover:bg-gray-100"}`}>
                <span className="md:p-2">
                    {icon}
                </span>
                {text}
            </button>
}
