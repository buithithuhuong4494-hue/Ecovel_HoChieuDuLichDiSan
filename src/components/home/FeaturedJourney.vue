
<script setup>
import {
  computed,
  onMounted,
  ref
} from 'vue'

import {
  getJourneys
} from '../../features/journeys/services/journeyService.js'

const journeys = ref([])
const loading = ref(true)
const errorMessage = ref('')

const featuredJourneys = computed(() => {
  return [...journeys.value]
    .sort((a, b) => b.id - a.id)
    .slice(0, 3)
    .reverse()
    .map(journey => {
      const locations = [
        ...(journey.journey_locations ?? [])
      ]
        .sort((a, b) => a.stop_order - b.stop_order)
        .map(item => item.locations)
        .filter(Boolean)

      return {
        ...journey,
        locations,
        image:
          journey.cover_image_url ||
          locations[0]?.image_url ||
          '/images/Dinh_Doc_Lap.jpg'
      }
    })
})

onMounted(async () => {
  try {
    journeys.value = await getJourneys()
  } catch (error) {
    console.error(
      'Lỗi tải hành trình nổi bật:',
      error
    )

    errorMessage.value =
      'Không thể tải hành trình nổi bật.'
  } finally {
    loading.value = false
  }
})
</script>

<template>
  <section class="featured-journey">
    <div class="home-section-heading">
      <span class="home-tag">
        HÀNH TRÌNH NỔI BẬT
      </span>

      <h2>
        Chọn hành trình bạn muốn khám phá
      </h2>

      <p>
        Từ miền Tây sông nước đến những miền di sản
        và thiên nhiên hùng vĩ, mỗi hành trình
        đều mang một dấu ấn riêng.
      </p>
    </div>

    <p
      v-if="loading"
      class="featured-state"
    >
      Đang tải hành trình...
    </p>

    <p
      v-else-if="errorMessage"
      class="featured-state"
    >
      {{ errorMessage }}
    </p>

    <template v-else-if="featuredJourneys.length">
      <div class="featured-grid-new">
        <article
          v-for="journey in featuredJourneys"
          :key="journey.id"
          class="featured-card-new"
        >
          <div class="featured-image-new">
            <img
              :src="journey.image"
              :alt="journey.name"
              loading="lazy"
            />
          </div>

          <div class="featured-content-new">
            <div class="featured-journey-top">
              <span class="journey-badge-new">
                HÀNH TRÌNH
              </span>

              <span class="journey-count-new">
                {{ journey.locations.length }} điểm đến
              </span>
            </div>

            <h3>
              {{ journey.name }}
            </h3>

            <p class="featured-description-new">
              {{
                journey.description ||
                'Khám phá những điểm đến thú vị cùng ECOVEL.'
              }}
            </p>

            <div
              v-if="journey.locations.length"
              class="featured-location-list"
            >
              <span
                v-for="location in journey.locations"
                :key="location.id"
              >
                {{ location.name }}
              </span>
            </div>

            <RouterLink
              :to="`/journeys/${journey.id}`"
              class="featured-journey-button"
            >
              Khám phá hành trình →
            </RouterLink>
          </div>
        </article>
      </div>

      <div class="featured-view-all">
        <RouterLink
          to="/journeys"
          class="featured-view-all-button"
        >
          Xem tất cả hành trình →
        </RouterLink>
      </div>
    </template>

    <p
      v-else
      class="featured-state"
    >
      Chưa có hành trình nổi bật.
    </p>
  </section>
</template>
