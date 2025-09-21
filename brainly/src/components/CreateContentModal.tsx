import { CrossIcon } from "../icons/CrossIcon"
import { Input } from "./Input"
import Button from "./Button"
import { useRef, useState } from "react";
import { BACKEND_URL } from "../config";
import axios from "axios";

interface CreateContentModalProps{
    open: boolean;
    onClose: ()=> void;
}

enum ContentType {
    Youtube = "youtube",
    Twitter = "twitter"
}

export function CreateContentModal({open, onClose}: CreateContentModalProps) {

    const titleRef = useRef<HTMLInputElement>(null);
    const linkRef = useRef<HTMLInputElement>(null);
    const [type, setType] = useState(ContentType.Youtube);

    async function addContent() {
        
        const title = titleRef.current?.value;
        const link = linkRef.current?.value;

        await axios.post(`${BACKEND_URL}/api/v1/content`,{
            link,
            title,
            type
        },{ 
            headers: {
                "Authorization": localStorage.getItem("token")
            }
        })

        onClose();
    }

    return <div>
        {open && <div>
                    <div className="w-screen h-screen bg-slate-500 fixed top-0 left-0 opacity-60 flex justify-center">

                    </div>
                    <div className="w-screen h-screen fixed top-0 left-0  flex justify-center">
                    <div className="flex flex-col justify-center">
                        <span className="bg-white opacity-100 p-4 rounded">
                            <div className="flex justify-end cursor-pointer">
                                <div onClick={onClose} >
                                    <CrossIcon/>
                                </div>
                                
                            </div>
                            <div>
                                <Input reference={titleRef} placeholder={"Title"}/>
                                <Input reference={linkRef} placeholder={"Link"}/>
                            </div>
                            <div>
                                <h1>Type</h1>
                                <div className="flex gap-1 p-4 justify-center pb-2">
                                    <Button text="Youtube" size="lg" variant={type === ContentType.Youtube ? "primary" : "secondary"} onClick={()=>{
                                        setType(ContentType.Youtube)
                                    }}></Button>
                                    <Button text="Twitter" size="lg" variant={type === ContentType.Twitter ? "primary" : "secondary"} onClick={()=>{
                                        setType(ContentType.Twitter)
                                    }}></Button>
                                </div>
                            </div>
                            <div className="flex justify-center">
                                <Button onClick={addContent} variant="primary" text="Submit" size="md"/>
                            </div>
                            
                        </span>
                    </div>    
                </div>
        </div>
        
        }
    </div>
}

