import peyush from '@/assets/founders/peyush-bansal.webp.asset.json';
import alakh from '@/assets/founders/alakh-pandey.webp.asset.json';

export interface Founder {
  id: string;
  name: string;
  role: string;
  company: string;
  country: 'India';
  sector: string;
  domain: string;
  education: string;
  experience: string;
  description: string;
  skills: string[];
  source: string;
  checkedAt: string;
  photo?: string;
}

const common = { country: 'India' as const, checkedAt: '2026-12-06' };
export const founders: Founder[] = [
  { ...common, id: 'harshil', name: 'Harshil Mathur', role: 'Co-founder & CEO', company: 'Razorpay', sector: 'Fintech', domain: 'razorpay.com', education: 'IIT Roorkee', experience: 'Co-founded Razorpay in 2014.', description: 'Developer-friendly payments and money management for Indian businesses.', skills: ['payments', 'fintech', 'api', 'engineering'], source: 'https://www.ycombinator.com/companies/razorpay' },
  { ...common, id: 'shashank', name: 'Shashank Kumar', role: 'Co-founder', company: 'Razorpay', sector: 'Fintech', domain: 'razorpay.com', education: 'IIT Roorkee', experience: 'Co-founded Razorpay in 2014.', description: 'Developer-friendly payments and money management for Indian businesses.', skills: ['payments', 'fintech', 'api', 'engineering'], source: 'https://www.ycombinator.com/companies/razorpay' },
  { ...common, id: 'nithin', name: 'Nithin Kamath', role: 'Founder & CEO', company: 'Zerodha', sector: 'Fintech', domain: 'zerodha.com', education: '', experience: 'Bootstrapped Zerodha in 2010 to address the challenges he faced as a trader.', description: 'An Indian brokerage focused on accessible investing and trading.', skills: ['investing', 'finance', 'trading', 'fintech'], source: 'https://zerodha.com/about/' },
  { ...common, id: 'nikhil', name: 'Nikhil Kamath', role: 'Co-founder & CFO', company: 'Zerodha', sector: 'Fintech', domain: 'zerodha.com', education: '', experience: 'Co-founder of Zerodha, listed on its official leadership page.', description: 'An Indian brokerage focused on accessible investing and trading.', skills: ['investing', 'finance', 'trading', 'fintech'], source: 'https://zerodha.com/about/' },
  { ...common, id: 'alakh', name: 'Alakh Pandey', role: 'Founder & CEO', company: 'Physics Wallah', sector: 'Edtech', domain: 'pw.live', education: '', experience: 'Co-founded Physics Wallah in 2020 with Prateek Maheshwari to make education accessible across India.', description: 'Affordable education and exam preparation for students across Bharat.', skills: ['education', 'teaching', 'edtech', 'community'], source: 'https://www.pw.live/about-us', photo: alakh.url },
  { ...common, id: 'prateek', name: 'Prateek Maheshwari', role: 'Co-founder', company: 'Physics Wallah', sector: 'Edtech', domain: 'pw.live', education: 'IIT BHU', experience: 'Mechanical engineering graduate from IIT (BHU), Varanasi; co-founded Physics Wallah in 2020.', description: 'Affordable education and exam preparation for students across Bharat.', skills: ['education', 'edtech', 'engineering', 'technology'], source: 'https://www.pw.live/about-us' },
  { ...common, id: 'peyush', name: 'Peyush Bansal', role: 'Co-founder & CEO', company: 'Lenskart', sector: 'Consumer', domain: 'lenskart.com', education: '', experience: 'Co-founded the business incorporated as Valyoo Technologies in 2008; online operations began in 2010.', description: 'Accessible eyewear through online and offline retail.', skills: ['consumer', 'retail', 'ecommerce', 'product'], source: 'https://www.lenskart.com/corporate/about', photo: peyush.url },
  { ...common, id: 'akash', name: 'Akash Sinha', role: 'Co-founder', company: 'Cashfree Payments', sector: 'Fintech', domain: 'cashfree.com', education: '', experience: 'Co-founder of Cashfree Payments, a Y Combinator Summer 2017 company.', description: 'Payment collection, payouts, API banking and verification for Indian businesses.', skills: ['fintech', 'payments', 'api', 'engineering'], source: 'https://www.ycombinator.com/companies/cashfree-payments' },
  { ...common, id: 'reeju', name: 'Reeju Datta', role: 'Co-founder', company: 'Cashfree Payments', sector: 'Fintech', domain: 'cashfree.com', education: '', experience: 'Co-founder of Cashfree Payments, listed in Y Combinator’s company directory.', description: 'Payment collection, payouts, API banking and verification for Indian businesses.', skills: ['fintech', 'payments', 'api', 'engineering'], source: 'https://www.ycombinator.com/companies/cashfree-payments' },
];