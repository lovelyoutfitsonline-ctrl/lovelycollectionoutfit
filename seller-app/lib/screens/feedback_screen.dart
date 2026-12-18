import 'package:flutter/material.dart';
import 'package:http/http.dart' as http;
import 'dart:convert';
import 'feedback_chat_screen.dart';
import '../api_config.dart';
import '../theme/app_theme.dart';

class FeedbackScreen extends StatefulWidget {
  const FeedbackScreen({super.key});

  @override
  State<FeedbackScreen> createState() => _FeedbackScreenState();
}

class _FeedbackScreenState extends State<FeedbackScreen> {
  List<dynamic> _feedbackList = [];
  bool _isLoading = true;

  @override
  void initState() {
    super.initState();
    _fetchFeedback();
  }

  Future<void> _fetchFeedback() async {
    try {
      final response = await http.get(Uri.parse('${ApiConfig.baseUrl}/api/feedback'));
      if (response.statusCode == 200) {
        if (mounted) {
          setState(() {
            _feedbackList = jsonDecode(response.body);
            _isLoading = false;
          });
        }
      } else if (mounted) {
        setState(() => _isLoading = false);
      }
    } catch (e) {
      debugPrint('Error fetching feedback: $e');
      if (mounted) {
        setState(() => _isLoading = false);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.canvas,
      appBar: AppBar(
        backgroundColor: AppColors.surface,
        elevation: 0,
        title: const Text('Feedback'),
        bottom: const PreferredSize(
          preferredSize: Size.fromHeight(1),
          child: Divider(height: 1, color: AppColors.borderSubtle),
        ),
        actions: [
          IconButton(
            onPressed: _fetchFeedback,
            icon: const Icon(Icons.refresh_rounded, size: 21),
            tooltip: 'Refresh',
          ),
          const SizedBox(width: 4),
        ],
      ),
      body: _isLoading
          ? const Center(child: CircularProgressIndicator(strokeWidth: 2))
          : _feedbackList.isEmpty
              ? RefreshIndicator(
                  color: AppColors.ink,
                  onRefresh: _fetchFeedback,
                  child: ListView(
                    physics: const AlwaysScrollableScrollPhysics(),
                    padding: const EdgeInsets.all(24),
                    children: const [
                      SizedBox(height: 120),
                      Icon(Icons.chat_bubble_outline_rounded, size: 36, color: AppColors.inkMuted),
                      SizedBox(height: 12),
                      Text(
                        'No messages yet',
                        textAlign: TextAlign.center,
                        style: TextStyle(
                          color: AppColors.ink,
                          fontSize: 15,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                      SizedBox(height: 4),
                      Text(
                        'Customer messages and order inquiries will appear here.',
                        textAlign: TextAlign.center,
                        style: TextStyle(color: AppColors.inkMuted, fontSize: 12),
                      ),
                    ],
                  ),
                )
              : RefreshIndicator(
                  color: AppColors.ink,
                  onRefresh: _fetchFeedback,
                  child: ListView.builder(
                    padding: const EdgeInsets.fromLTRB(16, 16, 16, 140),
                    itemCount: _feedbackList.length,
                    itemBuilder: (context, index) {
                      return _buildFeedbackCard(context, _feedbackList[index]);
                    },
                  ),
                ),
    );
  }

  Widget _buildFeedbackCard(BuildContext context, dynamic feedback) {
    final customerName = (feedback['customerName'] ?? 'Customer').toString();
    final feedbackText = (feedback['comment'] ?? '').toString();
    final hasReply = feedback['reply'] != null && feedback['reply'].toString().isNotEmpty;
    final timeStr = feedback['createdAt'] != null
        ? DateTime.parse(feedback['createdAt']).toLocal().toString().split('.')[0]
        : 'Just now';
    final initials = customerName.length >= 2
        ? customerName.substring(0, 2).toUpperCase()
        : (customerName.isNotEmpty ? customerName.toUpperCase() : 'C');

    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: Material(
        color: AppColors.surface,
        borderRadius: BorderRadius.circular(12),
        child: InkWell(
          onTap: () async {
            final result = await Navigator.push(
              context,
              MaterialPageRoute(
                builder: (context) => FeedbackChatScreen(
                  feedbackId: feedback['_id'] ?? '',
                  customerName: customerName,
                  initialFeedback: feedbackText,
                  reply: feedback['reply'] ?? '',
                  time: timeStr,
                ),
              ),
            );
            if (result == true) {
              _fetchFeedback();
            }
          },
          borderRadius: BorderRadius.circular(12),
          child: Container(
            padding: const EdgeInsets.all(15),
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(12),
              border: Border.all(color: AppColors.border),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Container(
                      width: 38,
                      height: 38,
                      decoration: BoxDecoration(
                        color: AppColors.surfaceSubtle,
                        borderRadius: BorderRadius.circular(10),
                      ),
                      alignment: Alignment.center,
                      child: Text(
                        initials,
                        style: const TextStyle(
                          color: AppColors.ink,
                          fontWeight: FontWeight.w600,
                          fontSize: 13,
                        ),
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            customerName,
                            style: const TextStyle(
                              fontWeight: FontWeight.w600,
                              fontSize: 14,
                              color: AppColors.ink,
                            ),
                          ),
                          const SizedBox(height: 2),
                          Row(
                            children: List.generate(
                              5,
                              (i) => Icon(
                                Icons.star_rounded,
                                size: 13,
                                color: i < (feedback['rating'] ?? 5)
                                    ? AppColors.warning
                                    : AppColors.border,
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                    Column(
                      crossAxisAlignment: CrossAxisAlignment.end,
                      children: [
                        Text(
                          timeStr.split(' ')[0],
                          style: const TextStyle(color: AppColors.inkMuted, fontSize: 11),
                        ),
                        if (hasReply) ...[
                          const SizedBox(height: 4),
                          Container(
                            padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 2),
                            decoration: BoxDecoration(
                              color: AppColors.successBg,
                              borderRadius: BorderRadius.circular(6),
                              border: Border.all(color: AppColors.successBorder),
                            ),
                            child: const Text(
                              'Replied',
                              style: TextStyle(
                                color: AppColors.success,
                                fontSize: 10,
                                fontWeight: FontWeight.w600,
                              ),
                            ),
                          ),
                        ],
                      ],
                    ),
                  ],
                ),
                const SizedBox(height: 12),
                Text(
                  feedbackText,
                  style: const TextStyle(
                    color: AppColors.inkSecondary,
                    fontSize: 13,
                    height: 1.45,
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
