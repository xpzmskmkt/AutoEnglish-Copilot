'use strict'
// Static interface strings only. Navigation never invokes course actions.
module.exports = {
  steps:[
    ['登录并选择课程','点击「登录 WE Learn ↗」，在浏览器完成登录。返回后点击「扫描课程」，再选择课程。已登录可直接扫描。','前往设置','settings'],
    ['选择单元并刷新','在任务列表勾选学习单元，再到学习概览点击「刷新进度」，核对平台已确认的项目。','前往任务列表','tasks'],
    ['开始前核对设置','在学习概览点击「继续学习」，核对本轮目标正确率和 AI 设置，确认后才会开始。','前往学习概览','home']
  ],
  basic:'保留课程、作答范围和运行上限。已设置的高级参数仍然生效。',
  advanced:'可调整停留时间、每日上限、进度阈值、目标正确率和 AI 偏好。切换模式不会重置参数。'
}
