import nodemailer from 'nodemailer'
import isEmail from 'validator/lib/isEmail.js'

export function smtp(env) {
  const {SMTP_HOST:host, SMTP_USER:user, SMTP_PASS:pass, SMTP_FROM:from}=env
  const port=Number(env.SMTP_PORT||587)
  if (!host || !user || !pass || !from || !isEmail(from) || !Number.isInteger(port)) return null
  const transport=nodemailer.createTransport({
    host,port,auth:{user,pass},secure:port===465,requireTLS:true,
    connectionTimeout:10000, greetingTimeout:10000, socketTimeout:15000,
    disableFileAccess:true, disableUrlAccess:true
  })
  return resetMailer(transport,from)
}

export function resetMailer(transport,from) {
  return {
    verify:()=>transport.verify(),
    send:(to,link)=>transport.sendMail({
      from:{name:'Daybook',address:from},to:{address:to},
      subject:'Reset your Daybook password',
      text:[
        'Someone requested a new password for your Daybook account.',
        'To choose a new password, open this one-time link within 30 minutes.',
        link,
        'If you didn’t request a password reset, you can ignore this email. Your password will stay the same.'
      ].join('\n\n')
    })
  }
}
