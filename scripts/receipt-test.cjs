'use strict'

const test = require('node:test')
const assert = require('node:assert/strict')
const confirmation = require('../src/confirmation')

const navigate = async () => true
const sleep = async () => {}

test('consistent fa-circle returns not_recorded', async () => {
  const result = await confirmation.verify({
    navigate,
    read: async () => 'fa-circle',
    sleep,
    status: 'submitted'
  })
  assert.equal(result.status, 'not_recorded')
})

test('fa-lock returns unverified', async () => {
  const result = await confirmation.verify({
    navigate,
    read: async () => 'fa-lock',
    sleep,
    status: 'submitted'
  })
  assert.equal(result.status, 'unverified')
})

test('fa-spinner returns unverified', async () => {
  const result = await confirmation.verify({
    navigate,
    read: async () => 'fa-spinner',
    sleep,
    status: 'submitted'
  })
  assert.equal(result.status, 'unverified')
})

test('conflicting fa-check fa-circle returns unverified', async () => {
  const result = await confirmation.verify({
    navigate,
    read: async () => 'fa-check fa-circle',
    sleep,
    status: 'submitted'
  })
  assert.equal(result.status, 'unverified')
})

test('empty read returns unverified', async () => {
  const result = await confirmation.verify({
    navigate,
    read: async () => '',
    sleep,
    status: 'submitted'
  })
  assert.equal(result.status, 'unverified')
})

test('later fa-check returns submitted', async () => {
  let calls = 0
  const result = await confirmation.verify({
    navigate,
    read: async () => {
      calls += 1
      return calls === 1 ? 'fa-spinner' : 'fa-check'
    },
    sleep,
    status: 'submitted'
  })
  assert.equal(result.status, 'submitted')
})

