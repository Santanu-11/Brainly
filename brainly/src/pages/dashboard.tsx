import { useEffect, useState } from 'react'
import Button from '../components/Button.tsx'
import Card from '../components/Card.tsx'
import { CreateContentModal } from '../components/CreateContentModal.tsx'
import { PlusIcon } from '../icons/PlusIcon.tsx'
import { ShareIcon } from '../icons/ShareIcon.tsx'
import { Sidebar } from '../components/Sidebar.tsx'
import { useContent } from '../hooks/useContent.tsx'
import { BACKEND_URL } from '../config.ts'
import axios from 'axios'

const Dashboard = () => {
  const [modalOpen, setModalOpen] = useState(false);
  const {contents, refresh} = useContent();

  useEffect(()=>{
    refresh();
  }, [modalOpen])

  return (
    <>
      <div>
        <Sidebar/>
      </div>
      <div className='p-4 ml-72 min-h-screen bg-gray-100 border-2'>
        <CreateContentModal open={modalOpen} onClose={()=>{
          setModalOpen(false);
        }}/>
        <div className="flex justify-end gap-4">
          <Button onClick={()=>{
            setModalOpen(true)
          }} size="md" variant="primary" text="Add Content" startIcon={<PlusIcon size="md"/>}/>
          <Button onClick={async ()=>{
            const response = await axios.post(`${BACKEND_URL}/api/v1/brain/share`,{
                share: true
            },{
                headers:{
                  "Authorization": localStorage.getItem("token")
                }
            });
            const shareUrl = `http://localhost:5173/share/${response.data.hash}`
            alert(shareUrl)
            //copy the text to clipboard using clipboard js apis
          }}  size="md" variant="secondary" text="Share Brain" startIcon={<ShareIcon className="w-5 h-5"/>}/>
        </div>
        
        <div className="flex gap-4 flex-wrap">
          {contents.map(({type, link, title}) => <Card 
                      type={type} 
                      link={link} 
                      title={title}
          />)}
 
        </div>
        
      </div>
    </>
   
    
  )
}

export default Dashboard