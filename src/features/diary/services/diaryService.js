import { supabase } from '../../../lib/supabase.js'

const BUCKET = 'diary-images'

// Lấy thông tin tài khoản hiện tại
async function getCurrentUser() {
  const { data, error } = await supabase.auth.getUser()

  if (error) throw error

  if (!data.user) {
    throw new Error('Bạn cần đăng nhập để sử dụng nhật ký.')
  }

  return data.user
}

// Lấy danh sách nhật ký cá nhân
export async function getMyDiaries() {
  const user = await getCurrentUser()

  const { data, error } = await supabase
    .from('travel_diaries')
    .select(`
      *,
      journeys (*),
      diary_images (*)
    `)
    .eq('user_id', user.id)
    .order('created_at', { ascending: false })

  if (error) throw error

  const diaries = await Promise.all(
    (data || []).map(async (diary) => {
      const images = await Promise.all(
        (diary.diary_images || []).map(async (image) => {
          const { data: signedData, error: signedError } =
            await supabase.storage
              .from(BUCKET)
              .createSignedUrl(image.image_path, 3600)

          return {
            ...image,
            url: signedError
              ? null
              : signedData?.signedUrl
          }
        })
      )

      return {
        ...diary,
        diary_images: images
      }
    })
  )

  return diaries
}

// Kiểm tra ảnh trước khi tải lên
function validateImage(file) {
  const allowedTypes = [
    'image/jpeg',
    'image/png',
    'image/webp'
  ]

  if (!allowedTypes.includes(file.type)) {
    throw new Error('Chỉ hỗ trợ ảnh JPG, PNG và WEBP.')
  }

  if (file.size > 5 * 1024 * 1024) {
    throw new Error('Mỗi ảnh không được vượt quá 5MB.')
  }
}

// Tải ảnh nhật ký lên Storage
async function uploadDiaryImage(userId, diaryId, file) {
  validateImage(file)

  const extensions = {
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp'
  }

  const extension = extensions[file.type]

  const fileName = `${crypto.randomUUID()}.${extension}`

  const imagePath = `${userId}/${diaryId}/${fileName}`

  const { error: uploadError } = await supabase.storage
    .from(BUCKET)
    .upload(imagePath, file, {
      contentType: file.type,
      upsert: false
    })

  if (uploadError) throw uploadError

  const { error: insertError } = await supabase
    .from('diary_images')
    .insert({
      diary_id: diaryId,
      image_path: imagePath
    })

  if (insertError) {
    await supabase.storage
      .from(BUCKET)
      .remove([imagePath])

    throw insertError
  }

  return imagePath
}

// Tạo nhật ký mới
export async function createDiary(diaryData, files = []) {
  const user = await getCurrentUser()

  const title = diaryData.title?.trim()

  if (!title) {
    throw new Error('Vui lòng nhập tiêu đề nhật ký.')
  }

  if (!diaryData.journey_id) {
    throw new Error('Vui lòng chọn hành trình.')
  }

  for (const file of files) {
    validateImage(file)
  }

  const { data, error } = await supabase
    .from('travel_diaries')
    .insert({
      user_id: user.id,
      journey_id: diaryData.journey_id,
      title,
      content: diaryData.content?.trim() || '',
      travel_date: diaryData.travel_date || null
    })
    .select()
    .single()

  if (error) throw error

  try {
    for (const file of files) {
      await uploadDiaryImage(user.id, data.id, file)
    }
  } catch (error) {
    try {
      await deleteDiary(data.id)
    } catch (cleanupError) {
      console.error('Không thể dọn nhật ký:', cleanupError)
    }

    throw error
  }

  return data
}

// Chỉnh sửa nhật ký
export async function updateDiary(
  diaryId,
  diaryData,
  files = []
) {
  const user = await getCurrentUser()

  const title = diaryData.title?.trim()

  if (!title) {
    throw new Error('Vui lòng nhập tiêu đề nhật ký.')
  }

  if (!diaryData.journey_id) {
    throw new Error('Vui lòng chọn hành trình.')
  }

  for (const file of files) {
    validateImage(file)
  }

  const { data, error } = await supabase
    .from('travel_diaries')
    .update({
      journey_id: diaryData.journey_id,
      title,
      content: diaryData.content?.trim() || '',
      travel_date: diaryData.travel_date || null,
      updated_at: new Date().toISOString()
    })
    .eq('id', diaryId)
    .eq('user_id', user.id)
    .select()
    .single()

  if (error) throw error

  for (const file of files) {
    await uploadDiaryImage(user.id, diaryId, file)
  }

  return data
}

// Xóa một ảnh trong nhật ký
export async function deleteDiaryImage(imageId) {
  await getCurrentUser()

  const { data: image, error: findError } = await supabase
    .from('diary_images')
    .select('*')
    .eq('id', imageId)
    .single()

  if (findError) throw findError

  const { error: storageError } = await supabase.storage
    .from(BUCKET)
    .remove([image.image_path])

  if (storageError) throw storageError

  const { error } = await supabase
    .from('diary_images')
    .delete()
    .eq('id', imageId)

  if (error) throw error
}

// Xóa toàn bộ nhật ký
export async function deleteDiary(diaryId) {
  const user = await getCurrentUser()

  const { data: diary, error: findError } = await supabase
    .from('travel_diaries')
    .select(`
      id,
      diary_images (*)
    `)
    .eq('id', diaryId)
    .eq('user_id', user.id)
    .single()

  if (findError) throw findError

  const images = diary.diary_images || []

  if (images.length > 0) {
    const imagePaths = images.map(
      (image) => image.image_path
    )

    const { error: storageError } = await supabase.storage
      .from(BUCKET)
      .remove(imagePaths)

    if (storageError) throw storageError
  }

  const { error: imagesError } = await supabase
    .from('diary_images')
    .delete()
    .eq('diary_id', diaryId)

  if (imagesError) throw imagesError

  const { error } = await supabase
    .from('travel_diaries')
    .delete()
    .eq('id', diaryId)
    .eq('user_id', user.id)

  if (error) throw error

  return true
}