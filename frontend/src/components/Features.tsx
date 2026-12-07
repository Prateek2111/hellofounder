import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import waveBg from '@/assets/wave-bg.png';
import ctaBackground from '@/assets/background-image-02.webp';
import featureIcon01 from '@/assets/icons/feature-icon-01.png';
import featureIcon02 from '@/assets/icons/feature-icon-02.png';
import featureIcon03 from '@/assets/icons/feature-icon-03.png';
import featureIcon04 from '@/assets/icons/feature-icon-04.png';
import featureIcon05 from '@/assets/icons/feature-icon-05.png';

const featuresData = [
  {
    icon: featureIcon01,
    title: 'Background & CV Parsing',
    description: 'Upload your PDF or TXT CV to extract education, past companies, and skills automatically.',
  },
  {
    icon: featureIcon02,
    title: 'Ranked Founder Matching',
    description: 'Discover Indian startup founders ranked by shared school, company, skills, and sector interest.',
  },
  {
    icon: featureIcon03,
    title: 'Founder Profile View',
    description: 'Inspect each founder’s role, company, experience, education, and verified public source.',
  },
  {
    icon: featureIcon04,
    title: 'Personalized Cold Emails',
    description: 'Generate tailored drafts from what you have in common, edit them, and test-send to yourself.',
  },
  {
    icon: featureIcon05,
    title: 'Outreach Tracker',
    description: 'Track who was contacted, update statuses from Draft to Replied, and save next-step notes.',
  },
];

interface FeaturesProps extends React.ComponentProps<'section'> {}

const Features = ({ className, ...props }: FeaturesProps) => {
  return (
    <section className={cn('px-5 md:px-10 max-xs:px-5', className)} {...props}>
      <div className="max-w-[100rem] mx-auto">
        <div className="relative bg-[#fafafa] rounded-[4rem] max-xs:rounded-[3rem] overflow-hidden">
          <img
            src={waveBg}
            alt=""
            width={1920}
            height={1080}
            loading="lazy"
            decoding="async"
            className="absolute inset-0 w-full h-full object-cover opacity-20 z-[1] pointer-events-none"
          />

          <div className="relative z-[2] py-32 max-lg:py-24 max-xs:py-20">
            <div className="flex flex-col gap-8 px-12 max-lg:px-10 max-md:px-8 max-xs:px-4">
              <div className="flex flex-col gap-4 max-w-[50rem] mx-auto text-center">
                <span className="text-xs tracking-[1px] uppercase font-semibold">
                  Indian Startup Outreach
                </span>
                <h2 className="text-[4.5rem] max-lg:text-[3rem] max-md:text-[2rem] leading-[1.2] font-bold font-display">
                  Everything You Need to Reach Founders
                </h2>
                <div className="w-full">
                  <p className="text-muted-foreground text-lg leading-[1.4] font-normal">
                    From CV extraction to ranked Indian startup founders and personalized cold emails, Hello Founder streamlines your entire outreach workflow.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-3 max-lg:grid-cols-2 max-xs:grid-cols-1 gap-6">
                {featuresData.map((feature, index) => (
                  <div
                    key={index}
                    className="bg-white border border-[#f1f1f1] rounded-[30px] p-8 flex flex-col gap-6"
                  >
                    <img src={feature.icon} alt="" width={40} height={40} loading="lazy" decoding="async" className="w-10 h-10" />
                    <div className="flex flex-col gap-3">
                      <h3 className="text-2xl leading-[1.4] font-bold">{feature.title}</h3>
                      <p className="text-lg leading-[1.4] text-muted-foreground w-[90%] font-normal">
                        {feature.description}
                      </p>
                    </div>
                  </div>
                ))}

                <div
                  className="rounded-[30px] p-8 flex flex-col justify-between gap-6 bg-cover bg-center"
                  style={{ backgroundImage: `url(${ctaBackground})` }}
                >
                  <div className="flex flex-col gap-3">
                    <h3 className="text-2xl leading-[1.4] font-bold">Start Outreach</h3>
                    <p className="text-lg leading-[1.4] w-[90%] font-normal">
                      Sign in with Google, add your background, and connect with Indian startup founders.
                    </p>
                  </div>
                  <div>
                    <Button variant="invofy" size="invofy" asChild>
                      <Link to="/signin">Get Started</Link>
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default Features;
