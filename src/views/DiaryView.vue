<script setup>
import '../assets/styles/diary.css'
import AppHeader from '../components/layout/AppHeader.vue'
import AppFooter from '../components/layout/AppFooter.vue'
import DiaryDetailModal from '../components/diary/DiaryDetailModal.vue'

import { ref, computed, onMounted, onBeforeUnmount } from 'vue'

import {
    getMyDiaries,
    createDiary,
    updateDiary,
    deleteDiary,
    deleteDiaryImage
} from '../features/diary/services/diaryService.js'

import {
    getJourneys
} from '../features/journeys/services/journeyService.js'

const diaries = ref([])
const journeys = ref([])
const loading = ref(true)
const saving = ref(false)
const showForm = ref(false)
const editingId = ref(null)

const errorMessage = ref('')
const successMessage = ref('')

const selectedFiles = ref([])
const previews = ref([])
const existingImages = ref([])

// Xem chi tiết nhật ký và chuyển ảnh
const selectedDiary = ref(null)
const selectedImageIndex = ref(0)

function openDiary(diary, index = 0) {
    selectedImageIndex.value = index
    selectedDiary.value = diary
}

function closeDiary() {
    selectedDiary.value = null
    selectedImageIndex.value = 0
}

const form = ref({
    journey_id: '',
    title: '',
    content: '',
    travel_date: ''
})

// Thống kê nhật ký
const totalImages = computed(() =>
    diaries.value.reduce(
        (total, diary) =>
            total + (diary.diary_images?.length || 0),
        0
    )
)

const totalJourneys = computed(() =>
    new Set(
        diaries.value
            .map(diary => diary.journey_id)
            .filter(id => id != null)
    ).size
)

// Tải dữ liệu
async function loadData() {
    loading.value = true

    try {
        const [diaryData, journeyData] = await Promise.all([
            getMyDiaries(),
            getJourneys()
        ])

        diaries.value = diaryData || []
        journeys.value = journeyData || []
    } catch (error) {
        errorMessage.value =
            error.message || 'Không thể tải dữ liệu nhật ký.'
    } finally {
        loading.value = false
    }
}

// Xóa ảnh xem trước
function clearPreviews() {
    previews.value.forEach(item => {
        URL.revokeObjectURL(item.url)
    })

    previews.value = []
    selectedFiles.value = []
}

// Đặt lại form
function resetForm() {
    form.value = {
        journey_id: '',
        title: '',
        content: '',
        travel_date: ''
    }

    editingId.value = null
    existingImages.value = []

    clearPreviews()
}

// Mở form viết nhật ký
function openForm() {
    resetForm()

    errorMessage.value = ''
    successMessage.value = ''
    showForm.value = true
}

// Đóng form
function closeForm() {
    showForm.value = false
    resetForm()
}

// Chọn ảnh từ thiết bị
function handleFiles(event) {
    const files = Array.from(event.target.files || [])

    errorMessage.value = ''

    for (const file of files) {
        if (
            !['image/jpeg', 'image/png', 'image/webp']
                .includes(file.type)
        ) {
            errorMessage.value =
                'Chỉ hỗ trợ ảnh JPG, PNG và WEBP.'
            continue
        }

        if (file.size > 5 * 1024 * 1024) {
            errorMessage.value =
                'Dung lượng mỗi ảnh không được vượt quá 5MB.'
            continue
        }

        if (
            selectedFiles.value.length +
            existingImages.value.length >= 10
        ) {
            errorMessage.value =
                'Mỗi nhật ký chỉ được lưu tối đa 10 ảnh.'
            break
        }

        selectedFiles.value.push(file)

        previews.value.push({
            url: URL.createObjectURL(file),
            name: file.name
        })
    }

    event.target.value = ''
}

// Xóa ảnh chưa lưu
function removePreview(index) {
    URL.revokeObjectURL(previews.value[index].url)

    previews.value.splice(index, 1)
    selectedFiles.value.splice(index, 1)
}

// Chỉnh sửa nhật ký
function editDiary(diary) {
    resetForm()

    editingId.value = diary.id

    form.value = {
        journey_id: diary.journey_id,
        title: diary.title,
        content: diary.content || '',
        travel_date: diary.travel_date || ''
    }

    existingImages.value = [
        ...(diary.diary_images || [])
    ]

    errorMessage.value = ''
    successMessage.value = ''
    showForm.value = true

    window.scrollTo({
        top: 0,
        behavior: 'smooth'
    })
}

// Lưu nhật ký
async function saveDiary() {
    if (saving.value) return

    if (!form.value.journey_id) {
        errorMessage.value =
            'Vui lòng chọn hành trình.'
        return
    }

    if (!form.value.title.trim()) {
        errorMessage.value =
            'Vui lòng nhập tiêu đề nhật ký.'
        return
    }

    saving.value = true
    errorMessage.value = ''
    successMessage.value = ''

    const diaryData = {
        ...form.value,
        title: form.value.title.trim().normalize('NFC'),
        content: form.value.content.trim().normalize('NFC'),
        travel_date: form.value.travel_date || null
    }

    try {
        if (editingId.value !== null) {
            await updateDiary(
                editingId.value,
                diaryData,
                selectedFiles.value
            )

            successMessage.value =
                'Đã cập nhật nhật ký thành công!'
        } else {
            await createDiary(
                diaryData,
                selectedFiles.value
            )

            successMessage.value =
                'Đã lưu kỷ niệm mới của bạn!'
        }

        closeForm()
        await loadData()
    } catch (error) {
        errorMessage.value =
            error.message || 'Không thể lưu nhật ký.'
    } finally {
        saving.value = false
    }
}

// Xóa nhật ký
async function removeDiary(id) {
    const confirmed = window.confirm(
        'Bạn có chắc muốn xóa nhật ký này không?'
    )

    if (!confirmed) return

    errorMessage.value = ''
    successMessage.value = ''

    try {
        await deleteDiary(id)

        if (editingId.value === id) {
            closeForm()
        }

        successMessage.value =
            'Đã xóa nhật ký thành công.'

        await loadData()
    } catch (error) {
        errorMessage.value =
            error.message || 'Không thể xóa nhật ký.'
    }
}

// Xóa ảnh đã lưu
async function removeSavedImage(id) {
    const confirmed = window.confirm(
        'Ảnh sẽ bị xóa ngay. Bạn có muốn tiếp tục?'
    )

    if (!confirmed) return

    errorMessage.value = ''

    try {
        await deleteDiaryImage(id)

        existingImages.value =
            existingImages.value.filter(
                image => image.id !== id
            )

        await loadData()
    } catch (error) {
        errorMessage.value =
            error.message || 'Không thể xóa hình ảnh.'
    }
}

// Định dạng ngày tháng
function formatDate(value) {
    if (!value) return ''

    if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        const [year, month, day] = value.split('-')
        return `${day}/${month}/${year}`
    }

    return new Date(value).toLocaleDateString('vi-VN')
}

// Hiển thị tên hành trình
function journeyName(diary) {
    return (
        diary.journeys?.name ||
        diary.journeys?.title ||
        journeys.value.find(
            journey => journey.id === diary.journey_id
        )?.name ||
        'Hành trình ECOVEL'
    ).normalize('NFC')
}

onMounted(loadData)
onBeforeUnmount(clearPreviews)
</script>

<template>
    <AppHeader />

    <main class="diary-page">
        <div class="diary-container">

            <!-- BANNER NHẬT KÝ -->
            <section class="diary-hero">
                <div class="diary-hero-content">

                    <span class="diary-label">
                        KÝ ỨC CỦA RIÊNG BẠN
                    </span>

                    <h1>
                        Mỗi hành trình,<br>
                        một câu chuyện.
                    </h1>

                    <p>
                        Lưu giữ những khoảnh khắc đáng nhớ,
                        những vùng đất đã đi qua và những
                        cảm xúc của riêng bạn cùng ECOVEL.
                    </p>

                    <button class="diary-primary-button" :disabled="saving" @click="openForm">
                        + Viết nhật ký mới
                    </button>

                </div>

                <div class="diary-hero-image">
                    <img src="/images/dong-bang-song-cuu-long.jpg" alt="Kỷ niệm hành trình ECOVEL">
                </div>
            </section>

            <!-- THỐNG KÊ -->
            <section class="diary-stats">

                <div class="diary-stat">
                    <span>📖</span>
                    <strong>{{ diaries.length }}</strong>
                    <p>Bài nhật ký</p>
                </div>

                <div class="diary-stat">
                    <span>📷</span>
                    <strong>{{ totalImages }}</strong>
                    <p>Khoảnh khắc đã lưu</p>
                </div>

                <div class="diary-stat">
                    <span>🌿</span>
                    <strong>{{ totalJourneys }}</strong>
                    <p>Hành trình lưu giữ</p>
                </div>

            </section>

            <!-- THÔNG BÁO -->
            <div v-if="errorMessage" class="diary-message diary-error" role="alert">
                {{ errorMessage }}
            </div>

            <div v-if="successMessage" class="diary-message diary-success" role="status">
                {{ successMessage }}
            </div>

            <!-- FORM VIẾT NHẬT KÝ -->
            <section v-if="showForm" class="diary-form-card">

                <div class="diary-form-heading">

                    <div>
                        <span class="diary-label">
                            LƯU GIỮ KỶ NIỆM
                        </span>

                        <h2>
                            {{
                                editingId !== null
                                    ? 'Chỉnh sửa nhật ký'
                                    : 'Viết nhật ký mới'
                            }}
                        </h2>
                    </div>

                    <button class="diary-close" :disabled="saving" aria-label="Đóng form" @click="closeForm">
                        ✕
                    </button>

                </div>

                <form @submit.prevent="saveDiary">

                    <fieldset :disabled="saving" class="diary-fieldset">

                        <!-- Chọn hành trình và ngày -->
                        <div class="diary-form-row">

                            <div class="diary-field">
                                <label for="diary-journey">
                                    Hành trình
                                </label>

                                <select id="diary-journey" v-model="form.journey_id" required>
                                    <option value="">
                                        Chọn hành trình
                                    </option>

                                    <option v-for="journey in journeys" :key="journey.id" :value="journey.id">
                                        {{
                                            (journey.name || journey.title || '')
                                                .normalize('NFC')
                                        }}
                                    </option>
                                </select>
                            </div>

                            <div class="diary-field">
                                <label for="diary-date">
                                    Ngày trải nghiệm
                                </label>

                                <input id="diary-date" v-model="form.travel_date" type="date" required>
                            </div>

                        </div>

                        <!-- Tiêu đề -->
                        <div class="diary-field">
                            <label for="diary-title">
                                Tiêu đề nhật ký
                            </label>

                            <input id="diary-title" v-model="form.title" type="text"
                                placeholder="Một ngày đáng nhớ tại..." maxlength="150" required>
                        </div>

                        <!-- Nội dung -->
                        <div class="diary-field">
                            <label for="diary-content">
                                Câu chuyện của bạn
                            </label>

                            <textarea id="diary-content" v-model="form.content" rows="6"
                                placeholder="Hôm nay bạn đã khám phá những gì? Hãy lưu lại những cảm xúc và kỷ niệm của mình..."></textarea>
                        </div>

                        <!-- Tải hình ảnh -->
                        <div class="diary-field">

                            <label>Hình ảnh kỷ niệm</label>

                            <label class="diary-upload">

                                <span>📷</span>

                                <strong>
                                    Chọn ảnh từ thiết bị
                                </strong>

                                <small>
                                    JPG, PNG, WEBP · Tối đa 5MB/ảnh
                                </small>

                                <small>
                                    Tối đa 10 ảnh mỗi nhật ký
                                </small>

                                <input type="file" accept="image/jpeg,image/png,image/webp" multiple
                                    @change="handleFiles">

                            </label>

                        </div>

                        <!-- Xem trước hình ảnh -->
                        <div class="diary-preview-grid">

                            <!-- Ảnh đã lưu -->
                            <div v-for="image in existingImages" :key="image.id" class="diary-preview">
                                <img v-if="image.url" :src="image.url" alt="Ảnh đã lưu">

                                <button type="button" aria-label="Xóa ảnh đã lưu" @click="removeSavedImage(image.id)">
                                    ✕
                                </button>
                            </div>

                            <!-- Ảnh mới chọn -->
                            <div v-for="(image, index) in previews" :key="image.url" class="diary-preview">
                                <img :src="image.url" :alt="image.name">

                                <button type="button" aria-label="Bỏ ảnh đã chọn" @click="removePreview(index)">
                                    ✕
                                </button>
                            </div>

                        </div>

                        <!-- Quyền riêng tư -->
                        <div class="diary-privacy">
                            🔒 Nhật ký cá nhân — chỉ dành cho tài khoản
                            của bạn.
                        </div>

                        <!-- Nút thao tác -->
                        <div class="diary-form-actions">

                            <button type="button" class="diary-secondary-button" @click="closeForm">
                                Hủy
                            </button>

                            <button type="submit" class="diary-primary-button" :disabled="saving">
                                {{
                                    saving
                                        ? 'Đang lưu...'
                                : 'Lưu nhật ký'
                                }}
                            </button>

                        </div>

                    </fieldset>
                </form>

            </section>

            <!-- DANH SÁCH NHẬT KÝ -->
            <section class="diary-collection">

                <span class="diary-label">
                    BỘ SƯU TẬP KỶ NIỆM
                </span>

                <h2>Nhật ký của tôi</h2>

                <p class="diary-section-description">
                    Những dấu chân và câu chuyện bạn đã
                    lưu lại trên mỗi hành trình.
                </p>

                <!-- Đang tải -->
                <div v-if="loading" class="diary-empty">
                    Đang tải nhật ký...
                </div>

                <!-- Chưa có nhật ký -->
                <div v-else-if="!diaries.length && errorMessage" class="diary-empty">
                    <p>Chưa thể hiển thị nhật ký.</p>

                    <button class="diary-primary-button" @click="loadData">
                        Tải lại
                    </button>
                </div>

                <div v-else-if="!diaries.length" class="diary-empty">

                    <span class="diary-empty-icon">
                        📖
                    </span>

                    <h3>
                        Câu chuyện của bạn đang chờ được viết
                    </h3>

                    <p>
                        Hãy lưu lại khoảnh khắc đầu tiên
                        trong hành trình khám phá của mình.
                    </p>

                    <button class="diary-primary-button" :disabled="saving" @click="openForm">
                        Viết nhật ký đầu tiên
                    </button>

                </div>

                <!-- Danh sách bài nhật ký -->
                <div v-else class="diary-grid">

                    <article v-for="diary in diaries" :key="diary.id" class="diary-card">

                        <!-- Ảnh đại diện nhật ký -->
                        <div class="diary-card-image" role="button" tabindex="0"
                            aria-label="Xem chi tiết nhật ký"
                            @click="openDiary(diary)"
                            @keydown.enter="openDiary(diary)"
                            @keydown.space.prevent="openDiary(diary)">

                            <img v-if="diary.diary_images?.[0]?.url" :src="diary.diary_images[0].url" :alt="diary.title"
                                loading="lazy">

                            <div v-else class="diary-placeholder">
                                📖
                            </div>

                            <span class="diary-image-count">
                                📷 {{ diary.diary_images?.length || 0 }}
                                ảnh
                            </span>

                        </div>

                        <!-- Nội dung nhật ký -->
                        <div class="diary-card-content">

                            <span class="diary-journey-name">
                                {{ journeyName(diary) }}
                            </span>

                            <h3 role="button" tabindex="0"
                                @click="openDiary(diary)"
                                @keydown.enter="openDiary(diary)"
                                @keydown.space.prevent="openDiary(diary)">
                                {{ (diary.title || '').normalize('NFC') }}
                            </h3>

                            <small class="diary-date">
                                📅 {{
                                    formatDate(
                                        diary.travel_date || diary.created_at
                                )
                                }}
                            </small>

                            <p class="diary-card-text">
                                {{ (diary.content || '').normalize('NFC') }}
                            </p>

                            <!-- Bộ sưu tập ảnh -->
                            <div class="diary-card-gallery">

                                <button v-for="(image, index) in (diary.diary_images || []).filter(item => item.url)"
                                    :key="image.id" type="button"
                                    :aria-label="`Xem ảnh ${index + 1}`"
                                    @click="openDiary(diary, index)">
                                    <img :src="image.url" alt="Kỷ niệm hành trình" loading="lazy">
                                </button>

                            </div>

                            <!-- Chỉnh sửa và xóa -->
                            <div class="diary-card-actions">

                                <button class="diary-edit-button" :disabled="saving" @click="editDiary(diary)">
                                    Chỉnh sửa
                                </button>

                                <button class="diary-delete-button" :disabled="saving" @click="removeDiary(diary.id)">
                                    Xóa
                                </button>

                            </div>

                        </div>

                    </article>

                </div>

            </section>

        </div>
    </main>

    <AppFooter />

    <DiaryDetailModal
        v-if="selectedDiary"
        :diary="selectedDiary"
        :initial-index="selectedImageIndex"
        @close="closeDiary"
    />
</template>
