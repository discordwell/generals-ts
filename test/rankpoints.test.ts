import assert from 'node:assert/strict'
import { test } from 'node:test'
import { CampaignManager, RTS } from '../src/engine/all.ts'

// The comparison with the reference begins each mission with points that it says itself, so it does not see this.
test('in Generals a mission begins with the experience of the one before it, in Zero Hour with none', () => {
  const campaigns = new CampaignManager()
  campaigns.setRankPoints(250)
  assert.equal(campaigns.getRankPoints(), 0)

  RTS.GENERALS = true
  assert.equal(campaigns.getRankPoints(), 250)
})
