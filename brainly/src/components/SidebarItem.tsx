import { ReactElement } from "react";

interface SidebarItemProps {
    text: string;
    icon: ReactElement;
}

export function SidebarItem({text, icon}: SidebarItemProps){
    return <div className="flex items-center gap-2 py-2 hover:bg-gray-100 
                cursor-pointer text-gray-700 rounded max-w-48 pl-4 
                transition-all">
                <div className="p-2 ">
                    {icon}
                </div>
                <div className="">
                    {text}
                </div>
            </div>
}