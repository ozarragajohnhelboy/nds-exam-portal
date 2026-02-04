const nodemailer = require('nodemailer');

const transporter = nodemailer.createTransport({
  host: process.env.NODE_ENV.EMAIL_HOST,
  port: process.env.NODE_ENV.EMAIL_PORT,
  auth: {
    user: process.env.NODE_ENV.EMAIL_USER,
    pass: process.env.NODE_ENV.EMAIL_PASS,
  },
});

/**
 * Sends submission confirmation email
 */
const sendSubmissionConfirmation = async (candidateEmail, candidateName, examTitle) => {
  // Generate a professional reference string
  const refId = `NDS-${Math.random().toString(36).toUpperCase().substring(7)}`;

  const mailOptions = {
    from: `"NDS Recruitment" <${process.env.NODE_ENV.EMAIL_USER}>`,
    to: candidateEmail,
    subject: `Receipt: ${examTitle} Submission Confirmed`,
    html: `
      <div style="background-color: #f3f2f1; padding: 40px 20px; font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; color: #323130;">
        <div style="max-width: 600px; margin: 0 auto; background-color: #ffffff; border: 1px solid #e1dfdd;">
          
          <div style="background-color: #0078d4; padding: 15px 25px;">
            <span style="color: #ffffff; font-size: 14px; font-weight: 600; letter-spacing: 0.5px; text-transform: uppercase;">
              National Data & Surveying Services
            </span>
          </div>

          <div style="padding: 30px;">
            <h2 style="color: #201f1e; font-size: 20px; font-weight: 600; margin-top: 0;">Submission Confirmed</h2>
            
            <p style="font-size: 14px; line-height: 1.5; color: #323130;">
              Hello ${candidateName},
            </p>
            
            <p style="font-size: 14px; line-height: 1.5; color: #323130;">
              This email confirms that your assessment for <strong>${examTitle}</strong> has been successfully synchronized with our evaluation servers.
            </p>

            <div style="background-color: #f3f2f1; border-left: 4px solid #0078d4; padding: 20px; margin: 25px 0;">
              <h4 style="margin-top: 0; margin-bottom: 10px; font-size: 14px; color: #201f1e;">Next Steps in Protocol:</h4>
              <ul style="color: #323130; font-size: 13px; line-height: 1.6; margin: 0; padding-left: 20px;">
                <li>The technical review team will analyze your diagnostic performance.</li>
                <li>Results are typically processed within 3-5 business days.</li>
                <li>Your candidate profile has been updated with this submission.</li>
              </ul>
            </div>

            <p style="font-size: 14px; color: #323130;">
              Thank you for your interest in NDS.
            </p>

            <div style="border-top: 1px solid #edebe9; margin-top: 30px; padding-top: 20px;">
              <p style="font-size: 11px; color: #605e5c; margin: 0;">
                <strong>Tracking ID:</strong> ${refId}<br>
                <strong>Timestamp:</strong> ${new Date().toUTCString()}
              </p>
            </div>
          </div>
        </div>

        <div style="max-width: 600px; margin: 0 auto; padding: 20px; text-align: left;">
          <p style="font-size: 11px; color: #a19f9d; margin: 0;">
            This is an automated system notification. Please do not modify the subject line if replying to this email.
          </p>
          <p style="font-size: 11px; color: #a19f9d; margin: 5px 0 0 0;">
            &copy; 2026 NDS Data & Surveying Services.
          </p>
        </div>
      </div>
    `,
  };

  try {
    await transporter.sendMail(mailOptions);
    console.log(`📧 Confirmation email sent to ${candidateEmail}`);
  } catch (error) {
    console.error('❌ Email failed to send:', error);
  }
};

/**
 * Sends reset password email
 */
const sendResetEmail = async (userEmail, userName, resetToken) => {
  const resetUrl = `${process.env.NODE_ENV.FRONTEND_URL}/reset-password?token=${resetToken}`;

  const htmlContent = `
    <div style="background-color: #f3f2f1; padding: 40px 20px; font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; color: #323130;">
        <div style="max-width: 600px; margin: 0 auto; background-color: #ffffff; border: 1px solid #e1dfdd; box-shadow: 0 2px 4px rgba(0,0,0,0.05);">
            
            <div style="background-color: #0078d4; padding: 20px; text-align: left;">
                <span style="color: #ffffff; font-size: 16px; font-weight: 600; letter-spacing: 0.5px;">
                    NDS Security Protocol
                </span>
            </div>

            <div style="padding: 40px 30px;">
                <h1 style="font-size: 20px; font-weight: 600; color: #201f1e; margin-top: 0; margin-bottom: 20px;">
                    Password Reset Request
                </h1>
                
                <p style="font-size: 14px; line-height: 1.5; color: #323130; margin-bottom: 20px;">
                    Hello <strong>${userName}</strong>,
                </p>
                
                <p style="font-size: 14px; line-height: 1.5; color: #323130; margin-bottom: 30px;">
                    A request has been initiated to reset the password for your National Data & Surveying Services account. Please use the button below to authorize this change.
                </p>

                <div style="margin-bottom: 30px;">
                    <a href="${resetUrl}" style="background-color: #0078d4; color: #ffffff; padding: 12px 24px; text-decoration: none; font-weight: 600; font-size: 14px; display: inline-block; border-radius: 2px;">
                        Reset Password
                    </a>
                </div>

                <p style="font-size: 12px; line-height: 1.4; color: #605e5c; border-top: 1px solid #edebe9; padding-top: 20px;">
                    <strong>Security Note:</strong> This link will expire in 60 minutes. If you did not request a password reset, you can safely ignore this email. No changes will be made to your account.
                </p>
            </div>
        </div>

        <div style="max-width: 600px; margin: 0 auto; padding: 20px 10px; text-align: left;">
            <p style="font-size: 11px; color: #a19f9d; margin: 0; text-transform: uppercase; letter-spacing: 1px;">
                National Data & Surveying Services | IT Security Department
            </p>
            <p style="font-size: 11px; color: #a19f9d; margin: 5px 0 0 0;">
                &copy; 2026 NDS Data. All rights reserved.
            </p>
        </div>
    </div>
    `;

  return transporter.sendMail({
    from: `"NDS Manila Talent Hub" <${process.env.NODE_ENV.EMAIL_USER}>`,
    to: userEmail,
    subject: "Reset your account password",
    html: htmlContent,
  });
};

module.exports = { sendSubmissionConfirmation, sendResetEmail, transporter };