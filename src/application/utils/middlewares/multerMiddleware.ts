import multer from 'multer'
import path from 'path'
import fs from 'fs'
import { env } from '@/infrastructure/env/env'

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = path.join(`${env.DIR}`, 'uploads/')

    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true })
    }
    cb(null, dir)
  },
  filename: (req, file, cb) => {
    cb(null, file.originalname)
  },
})

const upload = multer({ 
  storage,
  limits: {
    fileSize: 100 * 1024 * 1024, // 100MB limit for file uploads
  }
})

export default upload
