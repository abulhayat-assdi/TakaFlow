import { describe, expect, it } from 'vitest';
import { parseSmart } from '../apps/api/src/smart';

describe('Smart Entry parser', () => {
  it('splits spoken Bangla into separate expenses with word amounts', () => {
    const items = parseSmart(
      'আজ সকালে নাস্তা দেড়শো টাকা, রিকশায় ষাট, আর বিকাশ দিয়ে কাঁচাবাজার আটশো নব্বই',
    );
    expect(items.map((x) => [x.note, x.amount, x.intent])).toEqual([
      ['নাস্তা', '15000', 'expense'],
      ['রিকশা', '6000', 'expense'],
      ['কাঁচাবাজার', '89000', 'expense'],
    ]);
    expect(items[2]).toMatchObject({ wallet: 'bkash', topic: 'food' });
    expect(items[1]!.topic).toBe('transport');
  });
  it('reads thousands, halves and grouped digits', () => {
    expect(
      parseSmart('গতকাল সাড়ে তিন হাজার টাকার জামা কিনলাম')[0],
    ).toMatchObject({
      amount: '350000',
      topic: 'shopping',
      daysAgo: 1,
    });
    expect(parseSmart('বিদ্যুৎ বিল এক হাজার দুইশো টাকা')[0]!.amount).toBe(
      '120000',
    );
    expect(parseSmart('বাসা ভাড়া ১২,০০০ টাকা ব্যাংক থেকে')[0]).toMatchObject({
      amount: '1200000',
      wallet: 'bank',
      topic: 'rent',
    });
  });
  it('marks income and leaves future or transfer lines for review', () => {
    expect(
      parseSmart('ডিসেম্বরের বেতন পেলাম চল্লিশ হাজার টাকা')[0],
    ).toMatchObject({
      amount: '4000000',
      intent: 'income',
    });
    expect(parseSmart('কাল দুই হাজার টাকা দেব')[0]).toMatchObject({
      amount: '',
      intent: '',
    });
    expect(parseSmart('বিকাশে ৫০০ টাকা পাঠালাম')[0]!.intent).toBe('');
  });
  it('ignores number words used as ordinary words', () => {
    expect(parseSmart('আমি ভালো নয়')[0]!.amount).toBe('');
    expect(parseSmart('চা নয় টাকা')[0]!.amount).toBe('900');
  });
  it('splits speech that arrives without punctuation', () => {
    const items = parseSmart(
      'আজ সকালে নাস্তা দেড়শো টাকা রিকশায় ষাট আর বিকাশ দিয়ে কাঁচাবাজার আটশো নব্বই',
    );
    expect(items.map((x) => [x.note, x.amount])).toEqual([
      ['নাস্তা', '15000'],
      ['রিকশা', '6000'],
      ['কাঁচাবাজার', '89000'],
    ]);
    expect(parseSmart('দুই কেজি চাল ১৪০ টাকা')).toHaveLength(1);
    expect(parseSmart('দুই কেজি চাল ১৪০ টাকা')[0]!.amount).toBe('14000');
  });
  it('keeps English input working', () => {
    expect(
      parseSmart('I spent 150 taka on lunch and 60 on rickshaw').map(
        (x) => x.amount,
      ),
    ).toEqual(['15000', '6000']);
  });
  it('keeps notes short and hears "Dhaka" after a number as taka', () => {
    expect(parseSmart('আমি লাঞ্চে একশো টাকা খরচ করলাম')[0]).toMatchObject({
      note: 'লাঞ্চ',
      amount: '10000',
      intent: 'expense',
      topic: 'food',
    });
    expect(parseSmart('বেতন পেয়েছি চল্লিশ হাজার টাকা')[0]).toMatchObject({
      note: 'বেতন',
      intent: 'income',
    });
    expect(parseSmart('I spent 100 Dhaka for lunch')[0]).toMatchObject({
      note: 'lunch',
      amount: '10000',
    });
    expect(parseSmart('ঢাকা যাওয়ার বাস ভাড়া ৬০০ টাকা')[0]).toMatchObject({
      note: 'ঢাকা যাওয়ার বাস ভাড়া',
      amount: '60000',
    });
  });
});
