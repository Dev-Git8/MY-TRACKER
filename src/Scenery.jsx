import React from 'react'
import summit from './summit.jpg'

export function Scenery(){
  return <img className="landscape default-print" alt="" draggable={false} src={summit}/>
}

export function Logo(){
  return <svg width="30" height="28" viewBox="0 0 32 28" fill="currentColor" aria-hidden="true">
    <path d="M0 2h5v24H0zM8 2h5v24H8zM16 2h3a12 12 0 0 1 0 24h-3z"/>
  </svg>
}
