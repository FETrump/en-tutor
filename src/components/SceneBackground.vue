<template>
  <div class="scene">
    <div class="sun"></div>
    <div class="cloud c1"></div>
    <div class="cloud c2"></div>
    <div class="cloud c3"></div>
    <div class="grass"></div>
  </div>
</template>

<style scoped>
/* 卡通场景：渐变天空 + 太阳 + 三朵飘云 + 草地，铺满全屏不随内容滚动 */
.scene {
  position: fixed;
  inset: 0;
  z-index: -1;
  background: linear-gradient(180deg, #8fd7ff 0%, #d9f3ff 70%, #bdf0a5 70%, #8ede78 100%);
  overflow: hidden;
}
.sun {
  position: absolute;
  top: 6%;
  right: 8%;
  width: 110px;
  height: 110px;
  border-radius: 50%;
  background: #ffd93b;
  box-shadow: 0 0 60px 20px rgba(255, 217, 59, 0.55);
}
.cloud {
  position: absolute;
  background: #fff;
  border-radius: 50px;
  opacity: 0.92;
  animation: drift linear infinite;
}
.cloud::before,
.cloud::after {
  content: '';
  position: absolute;
  background: #fff;
  border-radius: 50%;
}
.c1 { top: 12%; width: 150px; height: 46px; animation-duration: 46s; }
.c1::before { width: 60px; height: 60px; top: -28px; left: 26px; }
.c1::after { width: 44px; height: 44px; top: -18px; left: 78px; }
.c2 { top: 30%; width: 110px; height: 36px; animation-duration: 64s; animation-delay: -20s; }
.c2::before { width: 46px; height: 46px; top: -22px; left: 18px; }
.c3 { top: 6%; width: 90px; height: 30px; animation-duration: 80s; animation-delay: -40s; }
.c3::before { width: 38px; height: 38px; top: -18px; left: 14px; }
.grass {
  position: absolute;
  bottom: 0;
  width: 100%;
  height: 30%;
  background:
    radial-gradient(circle at 20% 0%, #7ce066 0 40%, transparent 41%),
    radial-gradient(circle at 60% 0%, #6fd85b 0 35%, transparent 36%),
    #8ede78;
}
@keyframes drift {
  from { left: -20%; }
  to { left: 110%; }
}
</style>
