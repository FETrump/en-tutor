<template>
  <div class="scene">
    <div class="blob b1"></div>
    <div class="blob b2"></div>
    <div class="blob b3"></div>
  </div>
</template>

<style scoped>
/* 极简背景：浅灰底 + 顶部淡绿光 + 几个柔焦色斑，安静不抢内容 */
.scene {
  position: fixed;
  inset: 0;
  z-index: -1;
  background: var(--bg);
  overflow: hidden;
}
.scene::before {
  content: '';
  position: absolute;
  inset: 0;
  background: linear-gradient(180deg, rgba(88, 204, 2, 0.1) 0%, rgba(88, 204, 2, 0) 42%);
}
.blob {
  position: absolute;
  border-radius: 50%;
  filter: blur(70px);
  opacity: 0.5;
}
.b1 {
  width: 520px;
  height: 520px;
  background: #cdf6ad;
  top: -180px;
  left: -140px;
}
.b2 {
  width: 460px;
  height: 460px;
  background: #d8ecff;
  bottom: -200px;
  right: -120px;
}
.b3 {
  width: 320px;
  height: 320px;
  background: #f2e4ff;
  top: 42%;
  left: 62%;
  opacity: 0.35;
}
</style>
