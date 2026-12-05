import React, { useContext } from 'react'
import './RightSidebar.css'
import Avatar from '../Avatar/Avatar'
import usePeer from '../../hooks/UsePeer'
import { AppContext } from '../../context/AppContext'

const RightSidebar = () => {
  const { chatUser, userData, messages, logoutUser } = useContext(AppContext)

  const { peer, isOnline } = usePeer(chatUser?.rId)

  // show the opened contact, or yourself when no chat is open
  const profile = chatUser ? peer || chatUser.userData : userData
  const online = chatUser ? isOnline : true

  // all images shared in this chat (messages list is newest first)
  const media = chatUser
    ? (messages || []).filter((m) => m.image).map((m) => m.image)
    : []

  return (
    <div className='rs'>
      <div className='rs-profile'>
        <Avatar src={profile?.avatar} name={profile?.name} size={96} />
        <h3>
          {profile?.name}
          {online && <span className='dot' />}
        </h3>
        <p>{profile?.bio}</p>
      </div>

      <hr />

      {chatUser && (
        <div className='rs-media'>
          <p>Shared media</p>
          {media.length === 0 ? (
            <span className='rs-empty'>No images shared yet</span>
          ) : (
            <div>
              {media.map((url, index) => (
                <a key={index} href={url} target='_blank' rel='noreferrer'>
                  <img src={url} alt='' />
                </a>
              ))}
            </div>
          )}
        </div>
      )}

      <button onClick={logoutUser}>Logout</button>
    </div>
  )
}

export default RightSidebar