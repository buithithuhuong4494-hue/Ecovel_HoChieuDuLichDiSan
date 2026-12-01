
<script setup>
import {
  ref,
  computed,
  watch,
  onMounted,
  onBeforeUnmount
} from 'vue'

const props = defineProps({
  diary: {
    type: Object,
    required: true
  },

  initialIndex: {
    type: Number,
    default: 0
  }
})

const emit = defineEmits(['close'])

const currentIndex = ref(0)

const images = computed(() =>
  (props.diary.diary_images || [])
    .filter(image => image.url)
)

const currentImage = computed(() =>
  images.value[currentIndex.value] || null
)

const journeyName = computed(() =>
  (
    props.diary.journeys?.name ||
    props.diary.journeys?.title ||
    'Hành trình ECOVEL'
  ).normalize('NFC')
)

watch(
  [() => props.diary.id, () => props.initialIndex],
  () => {
    currentIndex.value = Math.max(
      0,
      Math.min(
        props.initialIndex,
        images.value.length - 1
      )
    )
  },
  { immediate: true }
)

function nextImage() {
  if (images.value.length <= 1) return

  currentIndex.value =
    (currentIndex.value + 1) %
    images.value.length
}

function previousImage() {
  if (images.value.length <= 1) return

  currentIndex.value =
    (
      currentIndex.value - 1 +
      images.value.length
    ) % images.value.length
}

function selectImage(index) {
  currentIndex.value = index
}

function closeModal() {
  emit('close')
}

function handleKeyboard(event) {
  if (event.key === 'Escape') {
    closeModal()
  }

  if (event.key === 'ArrowRight') {
    event.preventDefault()
    nextImage()
  }

  if (event.key === 'ArrowLeft') {
    event.preventDefault()
    previousImage()
  }
}

function formatDate(value) {
  if (!value) return ''

  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [year, month, day] = value.split('-')
    return `${day}/${month}/${year}`
  }

  return new Date(value)
    .toLocaleDateString('vi-VN')
}

let previousOverflow = ''

onMounted(() => {
  previousOverflow = document.body.style.overflow

  document.body.style.overflow = 'hidden'

  window.addEventListener(
    'keydown',
    handleKeyboard
  )
})

onBeforeUnmount(() => {
  document.body.style.overflow = previousOverflow

  window.removeEventListener(
    'keydown',
    handleKeyboard
  )
})
</script>

<template>
  <Teleport to="body">

    <div
      class="diary-modal-overlay"
      @click.self="closeModal"
    >

      <section
        class="diary-modal"
        role="dialog"
        aria-modal="true"
        aria-label="Chi tiết nhật ký"
      >

        <!-- TIÊU ĐỀ -->
        <div class="diary-modal-header">

          <div>
            <span class="diary-modal-journey">
              {{ journeyName }}
            </span>

            <h2>
              {{ (diary.title || '').normalize('NFC') }}
            </h2>
          </div>

          <button
            type="button"
            class="diary-modal-close"
            aria-label="Đóng nhật ký"
            @click="closeModal"
          >
            ✕
          </button>

        </div>

        <!-- TRÌNH CHIẾU HÌNH ẢNH -->
        <div
          v-if="currentImage"
          class="diary-modal-gallery"
        >

          <img
            :key="currentImage.id"
            :src="currentImage.url"
            :alt="`Ảnh kỷ niệm ${currentIndex + 1}`"
            class="diary-modal-main-image"
          >

          <!-- Ảnh trước -->
          <button
            v-if="images.length > 1"
            type="button"
            class="diary-modal-arrow diary-modal-prev"
            aria-label="Ảnh trước"
            @click="previousImage"
          >
            &#10094;
          </button>

          <!-- Ảnh tiếp theo -->
          <button
            v-if="images.length > 1"
            type="button"
            class="diary-modal-arrow diary-modal-next"
            aria-label="Ảnh tiếp theo"
            @click="nextImage"
          >
            &#10095;
          </button>

          <!-- Số thứ tự ảnh -->
          <span class="diary-modal-counter">
            {{ currentIndex + 1 }} / {{ images.length }}
          </span>

        </div>

        <!-- Không có ảnh -->
        <div
          v-else
          class="diary-modal-no-image"
        >
          <span>📖</span>
          <p>Nhật ký chưa có hình ảnh.</p>
        </div>

        <!-- DANH SÁCH ẢNH THU NHỎ -->
        <div
          v-if="images.length > 1"
          class="diary-modal-thumbnails"
        >

          <button
            v-for="(image, index) in images"
            :key="image.id"
            type="button"
            class="diary-modal-thumbnail"
            :class="{
              'is-active': index === currentIndex
            }"
            :aria-label="`Xem ảnh ${index + 1}`"
            :aria-pressed="index === currentIndex"
            @click="selectImage(index)"
          >
            <img
              :src="image.url"
              :alt="`Ảnh ${index + 1}`"
            >
          </button>

        </div>

        <!-- NỘI DUNG NHẬT KÝ -->
        <div class="diary-modal-content">

          <div class="diary-modal-date">
            📅 {{
              formatDate(
                diary.travel_date ||
                diary.created_at
              )
            }}
          </div>

          <h3>Câu chuyện của tôi</h3>

          <p>
            {{
              (diary.content ||
                'Chưa có nội dung cảm nhận.')
                .normalize('NFC')
            }}
          </p>

          <div class="diary-modal-privacy">
            🔒 Kỷ niệm riêng tư của bạn
          </div>

        </div>

      </section>

    </div>

  </Teleport>
</template>
