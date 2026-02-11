const nodemailer = require('nodemailer');

// 1. Define the mock COMPLETELY inside the factory
jest.mock('nodemailer', () => {
  const mockFn = jest.fn().mockResolvedValue({ messageId: '12345' });
  return {
    createTransport: jest.fn().mockReturnValue({
      sendMail: mockFn,
    }),
  };
});

// 2. Require your service
const { sendSubmissionConfirmation, sendResetEmail } = require('../../services/emailService');

describe('Email Service', () => {
  let mockSendMail;

  beforeEach(() => {
    // 3. Grab the mock function from the actual mocked module to use in expectations
    const transporter = nodemailer.createTransport();
    mockSendMail = transporter.sendMail;
    
    mockSendMail.mockClear();
    jest.spyOn(console, 'log').mockImplementation(() => {});
  });

  it('should call sendMail with correct confirmation details', async () => {
    const email = 'candidate@example.com';
    await sendSubmissionConfirmation(email, 'John Doe', 'Backend Test');

    expect(mockSendMail).toHaveBeenCalledTimes(1);
    expect(mockSendMail.mock.calls[0][0].to).toBe(email);
  });
});